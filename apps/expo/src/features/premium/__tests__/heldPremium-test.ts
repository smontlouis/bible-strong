import { isPremiumHere } from '../heldPremium'

jest.mock('~helpers/atomWithAsyncStorage', () => () => ({}))

const NOW = Date.parse('2026-12-30T12:00:00Z')
const held = { userId: 'ada', until: '2027-01-05T00:00:00Z' }

describe('Premium without an answer from RevenueCat', () => {
  it('holds until its end, for the same account', () => {
    expect(isPremiumHere({ kind: 'unknown' }, held, 'ada', NOW)).toBe(true)
    expect(isPremiumHere({ kind: 'unknown' }, { ...held, until: null }, 'ada', NOW)).toBe(true)
    expect(isPremiumHere({ kind: 'unknown' }, held, 'bob', NOW)).toBe(false)
    expect(isPremiumHere({ kind: 'unknown' }, held, 'ada', NOW + 10 * 86_400_000)).toBe(false)
    expect(isPremiumHere({ kind: 'unknown' }, null, 'ada', NOW)).toBe(false)
  })

  it('gives way to an answer', () => {
    expect(isPremiumHere({ kind: 'none' }, held, 'ada', NOW)).toBe(false)
  })
})
