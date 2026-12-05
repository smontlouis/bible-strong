jest.mock('expo/virtual/env', () => ({ env: process.env }))
const mockPosthog = {
  init: jest.fn(),
  register: jest.fn(),
  capture: jest.fn(),
  identify: jest.fn(),
  reset: jest.fn(),
  setPersonProperties: jest.fn(),
}
jest.mock('posthog-js', () => ({ __esModule: true, default: mockPosthog }))
const mockFirebase = {
  isSupported: jest.fn(async () => true),
  initializeAnalytics: jest.fn(() => ({})),
  logEvent: jest.fn(),
  setUserId: jest.fn(),
}
jest.mock('firebase/analytics', () => mockFirebase)
jest.mock('../firebaseApp.web', () => ({ firebaseApp: { options: { measurementId: 'G-TEST' } } }))
jest.mock('~desktop/isDesktopBuild', () => ({ IS_DESKTOP: false }))
jest.mock('../agentObservability', () => ({ appLogger: { warn: jest.fn() } }))

const storage = () => {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  }
}

describe('browser analytics', () => {
  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
    process.env.EXPO_PUBLIC_ANALYTICS_DEBUG = 'true'
    process.env.EXPO_PUBLIC_POSTHOG_KEY = 'phc_test'
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage: storage(), location: { origin: 'https://example.test' } },
      configurable: true,
    })
  })
  afterEach(() => {
    delete process.env.EXPO_PUBLIC_ANALYTICS_DEBUG
    delete process.env.EXPO_PUBLIC_POSTHOG_KEY
  })

  it('initializes once without cookies, autocapture or recordings, and sends route templates', async () => {
    const { trackAnalyticsScreen, identifyAnalyticsUser } = await import('../analytics.web')
    await identifyAnalyticsUser('uid')
    await trackAnalyticsScreen(['(app)', 'notes', '[id]'])
    await trackAnalyticsScreen(['(app)', 'notes', '[id]'])
    await identifyAnalyticsUser(null)
    expect(mockPosthog.init).toHaveBeenCalledTimes(1)
    expect(mockPosthog.init).toHaveBeenCalledWith(
      'phc_test',
      expect.objectContaining({
        api_host: 'https://eu.i.posthog.com',
        persistence: 'localStorage',
        autocapture: false,
        capture_pageview: false,
        disable_session_recording: true,
      })
    )
    expect(mockPosthog.register).toHaveBeenCalledWith(
      expect.objectContaining({ sample_rate: 1, surface: 'web' })
    )
    // A route seen twice in a day is one screen view.
    expect(mockPosthog.capture).toHaveBeenCalledTimes(1)
    expect(mockPosthog.capture).toHaveBeenCalledWith('$screen', {
      $screen_name: '[id]',
      path: '/notes/[id]',
    })
    expect(mockPosthog.identify).toHaveBeenCalledWith('uid', undefined)
    // Firebase keeps every page view and the account, unsampled and ungated.
    expect(mockFirebase.initializeAnalytics).toHaveBeenCalledWith(expect.anything(), {
      config: { send_page_view: false },
    })
    expect(mockFirebase.logEvent).toHaveBeenCalledTimes(2)
    expect(mockFirebase.logEvent).toHaveBeenCalledWith(expect.anything(), 'page_view', {
      page_title: '[id]',
      page_location: 'https://example.test/notes/[id]',
      page_path: '/notes/[id]',
      debug_mode: true,
    })
    expect(mockFirebase.setUserId).toHaveBeenCalledWith(expect.anything(), 'uid')
    expect(mockFirebase.setUserId).toHaveBeenLastCalledWith(expect.anything(), null)
    expect(mockPosthog.reset).toHaveBeenCalledTimes(1)
  })

  it('does not forget a guest who was never signed in', async () => {
    const { identifyAnalyticsUser } = await import('../analytics.web')
    await identifyAnalyticsUser(null)
    expect(mockPosthog.reset).not.toHaveBeenCalled()
  })

  it('does not load without a project key', async () => {
    delete process.env.EXPO_PUBLIC_POSTHOG_KEY
    const { trackAnalyticsEvent } = await import('../analytics.web')
    await trackAnalyticsEvent('plan_started')
    await trackAnalyticsEvent('paywall_viewed', { source: 'other', channel: 'web' })
    expect(mockPosthog.init).not.toHaveBeenCalled()
    // The detailed events never go to Firebase.
    expect(mockFirebase.logEvent).not.toHaveBeenCalled()
  })
})

describe('browser analytics on a sample of devices', () => {
  const devBefore = (globalThis as { __DEV__?: boolean }).__DEV__
  // Install ids on each side of the draw, found with the app's own hash.
  const installIdWhere = async (inSample: boolean) => {
    const { isInAnalyticsSample, ANALYTICS_SAMPLE_RATE } = await import('../analyticsCore')
    for (let index = 0; ; index++) {
      const id = `install-${index}`
      if (isInAnalyticsSample(id, ANALYTICS_SAMPLE_RATE) === inSample) return id
    }
  }
  const browser = (installId: string) => {
    const localStorage = storage()
    localStorage.setItem('bs.analytics.installId', installId)
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage, location: { origin: 'https://example.test' } },
      configurable: true,
    })
  }

  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
    process.env.EXPO_PUBLIC_POSTHOG_KEY = 'phc_test'
    ;(globalThis as { __DEV__?: boolean }).__DEV__ = false
  })
  afterEach(() => {
    delete process.env.EXPO_PUBLIC_POSTHOG_KEY
    ;(globalThis as { __DEV__?: boolean }).__DEV__ = devBefore
  })

  it('out of the sample, sends the funnel with rate 1 under the account, and nothing else', async () => {
    browser(await installIdWhere(false))
    const { trackAnalyticsEvent, identifyAnalyticsUser, setAnalyticsPerson, trackAppOpened } =
      await import('../analytics.web')
    await identifyAnalyticsUser('uid')
    await trackAnalyticsEvent('plan_started')
    await trackAppOpened()
    await setAnalyticsPerson({ premium: false })
    expect(mockPosthog.init).not.toHaveBeenCalled()

    await trackAnalyticsEvent('paywall_viewed', { source: 'assistant_limit', channel: 'web' })
    await trackAnalyticsEvent('plan_started')
    expect(mockPosthog.init).toHaveBeenCalledTimes(1)
    expect(mockPosthog.identify).toHaveBeenCalledWith('uid', undefined)
    expect(mockPosthog.capture).toHaveBeenCalledTimes(1)
    expect(mockPosthog.capture).toHaveBeenCalledWith('paywall_viewed', {
      source: 'assistant_limit',
      channel: 'web',
      sample_rate: 1,
    })
    expect(mockPosthog.setPersonProperties).not.toHaveBeenCalled()
  })

  it('in the sample, sends the funnel with rate 1 and the rest at the registered rate', async () => {
    browser(await installIdWhere(true))
    const { trackAnalyticsEvent } = await import('../analytics.web')
    await trackAnalyticsEvent('paywall_viewed', { source: 'other', channel: 'web' })
    await trackAnalyticsEvent('plan_started')
    expect(mockPosthog.register).toHaveBeenCalledWith(
      expect.objectContaining({ sample_rate: 0.1, surface: 'web' })
    )
    expect(mockPosthog.capture).toHaveBeenCalledWith('paywall_viewed', {
      source: 'other',
      channel: 'web',
      sample_rate: 1,
    })
    expect(mockPosthog.capture).toHaveBeenCalledWith('plan_started', {})
  })

  it('sends nothing from a development build, not even the funnel', async () => {
    ;(globalThis as { __DEV__?: boolean }).__DEV__ = true
    browser(await installIdWhere(true))
    const { trackAnalyticsEvent } = await import('../analytics.web')
    await trackAnalyticsEvent('paywall_viewed', { source: 'other', channel: 'web' })
    await trackAnalyticsEvent('plan_started')
    expect(mockPosthog.init).not.toHaveBeenCalled()
  })
})
