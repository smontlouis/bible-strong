import { studyDocumentView } from '../studyDocumentView'
import type { StudyDocumentResult } from '../verseSheet'

type Result = StudyDocumentResult<{ text: string }>
const done = (data?: Result, error: unknown = null) => ({
  data,
  error,
  isPending: !data && !error,
  isFetching: false,
})
const sheet: Result = { status: 'sheet', sheet: { text: 'Dieu aime' }, cached: true }
const view = (
  peek: ReturnType<typeof done>,
  write: ReturnType<typeof done> = done(),
  premiumVisible = true
) => studyDocumentView({ peek, write, premiumVisible })

describe('what a sheet of Strobi shows', () => {
  it('loads while the peek is asked, then shows what is stored', () => {
    expect(view(done())).toEqual({ kind: 'loading' })
    expect(view(done(sheet))).toEqual({ kind: 'document' })
  })

  it('waits for a peek asked again rather than trust a stale « not for you »', () => {
    const stale = { ...done({ status: 'missing', writable: false }), isFetching: true }
    expect(view(stale)).toEqual({ kind: 'loading' })
  })

  it('writes a missing one for this reader, then shows it', () => {
    const missing = done({ status: 'missing', writable: true })
    expect(view(missing)).toEqual({ kind: 'writing' })
    // A peek asked again meanwhile does not hide the text being written.
    expect(view({ ...missing, isFetching: true })).toEqual({ kind: 'writing' })
    expect(view(missing, done(sheet))).toEqual({ kind: 'document' })
    // Nor does one that failed: the writing goes on.
    expect(view({ ...missing, error: new Error('OFFLINE') })).toEqual({ kind: 'writing' })
  })

  it('says « not yet » under the paywall, for a reader who comes back without Premium', () => {
    expect(view(done({ status: 'missing', writable: false }))).toEqual({
      kind: 'not-yet',
      paywall: true,
    })
    expect(
      view(done({ status: 'missing', writable: true }), done({ status: 'premium-required' }), false)
    ).toEqual({ kind: 'not-yet', paywall: false })
  })

  it('ends a writing that waited too long on a failure the reader may retry', () => {
    const missing = done({ status: 'missing', writable: true })
    expect(view(missing, done(undefined, new Error('SHEET_FAILED')))).toEqual({
      kind: 'failed',
      offline: false,
    })
    expect(view(missing, done({ status: 'in-progress' }))).toEqual({
      kind: 'failed',
      offline: false,
    })
  })

  it('says a connection is needed, a sign-in, or that Strobi is busy', () => {
    expect(view(done(undefined, new Error('OFFLINE')))).toEqual({ kind: 'failed', offline: true })
    expect(view(done(undefined, new Error('SIGN_IN_REQUIRED')))).toEqual({ kind: 'sign-in' })
    expect(view(done({ status: 'missing', writable: true }), done({ status: 'busy' }))).toEqual({
      kind: 'busy',
    })
    expect(view(done({ status: 'unavailable' }))).toEqual({ kind: 'unavailable' })
  })
})
