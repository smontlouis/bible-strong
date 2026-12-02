import {
  analyticsRoute,
  createAnalyticsClient,
  createDailyGate,
  isInAnalyticsSample,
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
