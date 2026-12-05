jest.mock('expo/virtual/env', () => ({ env: process.env }))
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }))
const mockPosthog = {
  ready: jest.fn(async () => undefined),
  register: jest.fn(async () => undefined),
  capture: jest.fn(),
  identify: jest.fn(),
  reset: jest.fn(),
}
const mockPostHogConstructor = jest.fn(() => mockPosthog)
jest.mock('posthog-react-native', () => ({ PostHog: mockPostHogConstructor }))
jest.mock('@react-native-firebase/analytics', () => ({
  getAnalytics: jest.fn(() => ({})),
  logScreenView: jest.fn(),
  setUserId: jest.fn(),
}))
jest.mock('../agentObservability', () => ({ appLogger: { warn: jest.fn() } }))
const mockValues = new Map<string, string>()
jest.mock('../storage', () => ({
  storage: {
    getString: (key: string) => mockValues.get(key),
    set: (key: string, value: string) => void mockValues.set(key, value),
    remove: (key: string) => void mockValues.delete(key),
  },
}))

describe('native analytics on a sample of devices', () => {
  const devBefore = (globalThis as { __DEV__?: boolean }).__DEV__
  // Install ids on each side of the draw, found with the app's own hash.
  const installIdWhere = async (inSample: boolean) => {
    const { isInAnalyticsSample, ANALYTICS_SAMPLE_RATE } = await import('../analyticsCore')
    for (let index = 0; ; index++) {
      const id = `install-${index}`
      if (isInAnalyticsSample(id, ANALYTICS_SAMPLE_RATE) === inSample) return id
    }
  }

  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
    mockValues.clear()
    process.env.EXPO_PUBLIC_POSTHOG_KEY = 'phc_test'
    ;(globalThis as { __DEV__?: boolean }).__DEV__ = false
  })
  afterEach(() => {
    delete process.env.EXPO_PUBLIC_POSTHOG_KEY
    ;(globalThis as { __DEV__?: boolean }).__DEV__ = devBefore
  })

  it('out of the sample, sends the funnel with rate 1 under the account, and nothing else', async () => {
    mockValues.set('analytics.installId', await installIdWhere(false))
    const { trackAnalyticsEvent, identifyAnalyticsUser, setAnalyticsPerson } =
      await import('../analytics')
    await identifyAnalyticsUser('uid')
    await trackAnalyticsEvent('plan_started')
    await setAnalyticsPerson({ premium: false })
    expect(mockPostHogConstructor).not.toHaveBeenCalled()

    await trackAnalyticsEvent('assistant_limit_reached', { kind: 'daily', offers_premium: true })
    await trackAnalyticsEvent('plan_started')
    expect(mockPostHogConstructor).toHaveBeenCalledTimes(1)
    expect(mockPosthog.identify).toHaveBeenCalledWith('uid', undefined)
    expect(mockPosthog.capture).toHaveBeenCalledTimes(1)
    expect(mockPosthog.capture).toHaveBeenCalledWith('assistant_limit_reached', {
      kind: 'daily',
      offers_premium: true,
      sample_rate: 1,
    })
  })

  it('in the sample, sends the funnel with rate 1 and the rest at the registered rate', async () => {
    mockValues.set('analytics.installId', await installIdWhere(true))
    const { trackAnalyticsEvent } = await import('../analytics')
    await trackAnalyticsEvent('premium_restored', { active: true, channel: 'app_store' })
    await trackAnalyticsEvent('plan_started')
    expect(mockPosthog.register).toHaveBeenCalledWith(expect.objectContaining({ sample_rate: 0.1 }))
    expect(mockPosthog.capture).toHaveBeenCalledWith('premium_restored', {
      active: true,
      channel: 'app_store',
      sample_rate: 1,
    })
    expect(mockPosthog.capture).toHaveBeenCalledWith('plan_started', {})
  })

  it('sends nothing from a development build or without a key, not even the funnel', async () => {
    mockValues.set('analytics.installId', await installIdWhere(true))
    ;(globalThis as { __DEV__?: boolean }).__DEV__ = true
    let analytics = await import('../analytics')
    await analytics.trackAnalyticsEvent('paywall_viewed', { source: 'other', channel: 'ios' })

    jest.resetModules()
    ;(globalThis as { __DEV__?: boolean }).__DEV__ = false
    delete process.env.EXPO_PUBLIC_POSTHOG_KEY
    analytics = await import('../analytics')
    await analytics.trackAnalyticsEvent('paywall_viewed', { source: 'other', channel: 'ios' })
    expect(mockPostHogConstructor).not.toHaveBeenCalled()
  })
})
