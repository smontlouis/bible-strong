import {
  analyticsRoute,
  createAnalyticsClient,
  createDailyGate,
  FULL_SAMPLE_EVENTS,
  isFullSampleEvent,
  isInAnalyticsSample,
  type AnalyticsEvents,
  type AnalyticsTransport,
} from '../analyticsCore'

describe('analytics delivery', () => {
  it('preserves identity / event / logout order during asynchronous initialization', async () => {
    const calls: unknown[] = []
    const client = createAnalyticsClient(
      async () => ({
        identify: id => {
          calls.push(id)
        },
        event: name => {
          calls.push(name)
        },
      }),
      () => true,
      jest.fn()
    )
    void client.identify('account-id')
    void client.event('login')
    await client.identify(null)
    expect(calls).toEqual(['account-id', 'login', null])
  })

  it('recovers after a failed event without rejecting or preventing logout', async () => {
    const identify = jest.fn()
    const report = jest.fn()
    const client = createAnalyticsClient(
      async () => ({
        identify,
        event: () => {
          throw new Error('blocked')
        },
      }),
      () => true,
      report
    )
    await expect(client.event('page_view')).resolves.toBeUndefined()
    await client.identify(null)
    expect(report).toHaveBeenCalledTimes(1)
    expect(identify).toHaveBeenCalledWith(null, {})
  })

  it('does not initialize analytics when disabled', async () => {
    const load = jest.fn()
    await createAnalyticsClient(load, () => false, jest.fn()).event('login')
    expect(load).not.toHaveBeenCalled()
  })

  it('uses route templates instead of private document identifiers', () => {
    expect(analyticsRoute(['(app)', 'notes', '[id]'])).toEqual({
      path: '/notes/[id]',
      name: '[id]',
    })
  })

  it('draws a stable share of installations', () => {
    const ids = Array.from({ length: 10000 }, (_, index) => `install-${index}`)
    const followed = ids.filter(id => isInAnalyticsSample(id, 0.1)).length
    expect(followed).toBeGreaterThan(800)
    expect(followed).toBeLessThan(1200)
    expect(ids.map(id => isInAnalyticsSample(id, 0.1))).toEqual(
      ids.map(id => isInAnalyticsSample(id, 0.1))
    )
    expect(isInAnalyticsSample('any', 1)).toBe(true)
    expect(isInAnalyticsSample('any', 0)).toBe(false)
  })

  it('lets a key through once a day', () => {
    let now = new Date(2026, 11, 2, 9).getTime()
    const gate = createDailyGate(() => now)
    expect(gate('/bible')).toBe(true)
    expect(gate('/bible')).toBe(false)
    expect(gate('/strong')).toBe(true)
    now = new Date(2026, 11, 3, 9).getTime()
    expect(gate('/bible')).toBe(true)
  })

  it('drops undefined parameters', async () => {
    const event = jest.fn()
    const client = createAnalyticsClient(
      async () => ({ event, identify: jest.fn() }),
      () => true,
      jest.fn()
    )
    await client.event('logged_in', { method: undefined, count: 1 })
    expect(event).toHaveBeenCalledWith('logged_in', { count: 1 })
  })

  it('keeps the day of a gate across launches', () => {
    const now = () => new Date(2026, 11, 2, 9).getTime()
    let saved: string | undefined
    const store = { get: () => saved, set: (value: string) => void (saved = value) }
    expect(createDailyGate(now, store)('app')).toBe(true)
    // The app starts again the same day: a new gate reads the stored day.
    expect(createDailyGate(now, store)('app')).toBe(false)
  })
})

describe('the funnel sent from every device', () => {
  const recorder = () => {
    const calls: unknown[][] = []
    const transport: AnalyticsTransport = {
      event: (name, parameters) => void calls.push(['event', name, parameters]),
      identify: (userId, traits) => void calls.push(['identify', userId, traits]),
      setPerson: traits => void calls.push(['setPerson', traits]),
    }
    const load = jest.fn(async () => transport)
    return { calls, load }
  }

  it('lists the funnel and its neighbouring Strobi events, all in the catalog', () => {
    // The exact list, pinned: a name added or dropped must be added or dropped here too.
    const catalog: Record<(typeof FULL_SAMPLE_EVENTS)[number], true> = {
      assistant_opened: true,
      assistant_question_sent: true,
      assistant_answer_received: true,
      assistant_answer_failed: true,
      assistant_limit_reached: true,
      assistant_consent_answered: true,
      assistant_trial: true,
      assistant_sign_in: true,
      assistant_feedback_given: true,
      strobi_sheet_opened: true,
      strobi_experience_started: true,
      book_intro_opened: true,
      paywall_viewed: true,
      paywall_dismissed: true,
      paywall_plan_selected: true,
      premium_purchase_started: true,
      premium_purchased: true,
      premium_purchase_failed: true,
      premium_restored: true,
    }
    expect([...FULL_SAMPLE_EVENTS].sort()).toEqual(Object.keys(catalog).sort())
    expect(new Set(FULL_SAMPLE_EVENTS).size).toBe(FULL_SAMPLE_EVENTS.length)
    // Every name is an event of the catalog (checked by the typecheck, here and in the module).
    const known: (keyof AnalyticsEvents)[] = [...FULL_SAMPLE_EVENTS]
    expect(known).toEqual(expect.arrayContaining(['paywall_dismissed', 'paywall_plan_selected']))
    for (const name of ['app_opened', '$screen', 'bible_audio_listened', 'onboarding_step']) {
      expect(isFullSampleEvent(name)).toBe(false)
    }
  })

  it('out of the sample, sends only the funnel, with rate 1, after replaying the account', async () => {
    const { calls, load } = recorder()
    const client = createAnalyticsClient(
      load,
      () => true,
      jest.fn(),
      () => false
    )
    await client.identify('uid')
    await client.event('plan_started')
    await client.setPerson({ premium: false })
    expect(load).not.toHaveBeenCalled()

    await client.event('paywall_viewed', { source: 'assistant_limit', channel: 'app_store' })
    await client.event('app_opened', { surface: 'ios' })
    await client.setPerson({ premium: false })
    expect(calls).toEqual([
      ['identify', 'uid', {}],
      [
        'event',
        'paywall_viewed',
        { source: 'assistant_limit', channel: 'app_store', sample_rate: 1 },
      ],
    ])

    // Once the SDK runs, a sign-out reaches it directly.
    await client.identify(null)
    expect(calls.at(-1)).toEqual(['identify', null, {}])
  })

  it('out of the sample, replays a sign-out followed by another account', async () => {
    const { calls, load } = recorder()
    const client = createAnalyticsClient(
      load,
      () => true,
      jest.fn(),
      () => false
    )
    void client.identify('a')
    void client.identify(null)
    void client.identify('b')
    await client.event('premium_purchase_started', { plan: 'annual' })
    expect(calls).toEqual([
      ['identify', null, {}],
      ['identify', 'b', {}],
      ['event', 'premium_purchase_started', { plan: 'annual', sample_rate: 1 }],
    ])
  })

  it('in the sample, marks the funnel with rate 1 and leaves the others at the registered rate', async () => {
    const { calls, load } = recorder()
    const client = createAnalyticsClient(
      load,
      () => true,
      jest.fn(),
      () => true
    )
    await client.identify('uid')
    await client.event('premium_purchased', { plan: 'annual' })
    await client.event('plan_started')
    await client.setPerson({ premium: true })
    expect(calls).toEqual([
      ['identify', 'uid', {}],
      ['event', 'premium_purchased', { plan: 'annual', sample_rate: 1 }],
      ['event', 'plan_started', {}],
      ['setPerson', { premium: true }],
    ])
  })

  it('sends nothing, not even the funnel, when analytics are disabled', async () => {
    const { load } = recorder()
    for (const sampled of [() => true, () => false]) {
      const client = createAnalyticsClient(load, () => false, jest.fn(), sampled)
      await client.identify('uid')
      await client.event('paywall_viewed', { source: 'other', channel: 'web' })
      await client.event('plan_started')
    }
    expect(load).not.toHaveBeenCalled()
  })

  it('leaves a client without a sample untouched', async () => {
    const { calls, load } = recorder()
    const client = createAnalyticsClient(load, () => true, jest.fn())
    await client.event('paywall_viewed', { source: 'other' })
    expect(calls).toEqual([['event', 'paywall_viewed', { source: 'other' }]])
  })
})
