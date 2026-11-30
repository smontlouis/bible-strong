import { LAUNCH_TTL_MS, launchOutcome } from '../assistantLaunch'

describe('a page asking Strobi for a conversation', () => {
  it('starts it for an account, offers a visitor to sign in, drops it once old', () => {
    const request = { requestedAt: 1000 }
    expect(launchOutcome(request, { now: 1500, signedIn: true })).toBe('start')
    expect(launchOutcome(request, { now: 1500, signedIn: false })).toBe('sign-in')
    expect(launchOutcome(request, { now: 1001 + LAUNCH_TTL_MS, signedIn: false })).toBe('expired')
  })
})
