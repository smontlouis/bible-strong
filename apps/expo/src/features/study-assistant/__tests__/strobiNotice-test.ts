import { announcesStrobiNotice, strobiNoticeKind } from '../strobiNotice'

// The storage it reaches loads native modules.
jest.mock('~helpers/atomWithAsyncStorage', () => jest.fn(() => ({})))

describe('announcesStrobiNotice', () => {
  const first = { seen: false, premium: 'none', premiumVisible: true } as const

  it('announces the first text of a reader without Premium', () => {
    expect(announcesStrobiNotice(first)).toBe(true)
  })

  it('announces it once', () => {
    expect(announcesStrobiNotice({ ...first, seen: true })).toBe(false)
  })

  it('says nothing to Premium, nor to a reader who may be Premium', () => {
    expect(announcesStrobiNotice({ ...first, premium: 'active' })).toBe(false)
    expect(announcesStrobiNotice({ ...first, premium: 'unknown' })).toBe(false)
  })

  it('never mentions Premium where it is not sold', () => {
    expect(announcesStrobiNotice({ ...first, premiumVisible: false })).toBe(false)
  })
})

describe('strobiNoticeKind', () => {
  it('names the text that is there to read', () => {
    expect(strobiNoticeKind('chapter', { kind: 'document' })).toBe('chapter')
    expect(strobiNoticeKind('verse', { kind: 'document' })).toBe('verse')
  })

  it('says that Premium has a missing explanation written, where Premium is sold', () => {
    expect(strobiNoticeKind('verse', { kind: 'not-yet', paywall: true })).toBe('missing')
    expect(strobiNoticeKind('verse', { kind: 'not-yet', paywall: false })).toBeNull()
  })

  it('waits for the text, and leaves a failure or a sign-in to the sheet', () => {
    expect(strobiNoticeKind('chapter', { kind: 'loading' })).toBeNull()
    expect(strobiNoticeKind('chapter', { kind: 'sign-in' })).toBeNull()
    expect(strobiNoticeKind('verse', { kind: 'failed', offline: true })).toBeNull()
    expect(strobiNoticeKind('chapter', { kind: 'not-yet', paywall: true })).toBeNull()
  })
})
