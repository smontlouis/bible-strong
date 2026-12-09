import { markAccountEntryOrigin, takeAccountEntryOrigin } from '../accountEntryOrigin'

describe('accountEntryOrigin', () => {
  it('gives the origin once, to the account entry that follows the mark', () => {
    markAccountEntryOrigin('strobi', 1_000)
    expect(takeAccountEntryOrigin(2_000)).toBe('strobi')
    expect(takeAccountEntryOrigin(3_000)).toBeNull()
  })

  it('forgets a mark older than half an hour', () => {
    markAccountEntryOrigin('strobi', 0)
    expect(takeAccountEntryOrigin(30 * 60 * 1000 + 1)).toBeNull()
  })

  it('has nothing to give without a mark', () => {
    expect(takeAccountEntryOrigin()).toBeNull()
  })
})
