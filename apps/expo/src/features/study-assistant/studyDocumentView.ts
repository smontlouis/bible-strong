import type { StudyDocumentResult } from './verseSheet'

/** What a sheet of Strobi (a verse sheet, a chapter introduction) shows. */
export type StudyDocumentView =
  | { kind: 'loading' }
  /** Strobi writes it for this reader, its text showing as it comes. */
  | { kind: 'writing' }
  | { kind: 'sign-in' }
  /** Nothing could be read; `offline` when the device has no connection. */
  | { kind: 'failed'; offline: boolean }
  | { kind: 'busy' }
  | { kind: 'document' }
  /** Not written, and not written for this reader: the paywall opens over it where it is sold. */
  | { kind: 'not-yet'; paywall: boolean }
  | { kind: 'daily-limit' }
  | { kind: 'unavailable' }

/**
 * What the sheet shows from its two queries: the peek of what is stored, then, for a missing
 * document this reader may have written, the writing. A peek asked again after finding a
 * document this reader may not have written is waited for: the reader may have taken Premium
 * since, and a stale answer opens no paywall.
 */
export function studyDocumentView<D>({
  peek,
  write,
  premiumVisible,
}: {
  peek: { data?: StudyDocumentResult<D>; error: unknown; isPending: boolean; isFetching: boolean }
  write: { data?: StudyDocumentResult<D>; error: unknown; isPending: boolean }
  premiumVisible: boolean
}): StudyDocumentView {
  const stale = peek.isFetching && peek.data?.status === 'missing' && !peek.data.writable
  if (peek.isPending || stale) return { kind: 'loading' }
  const toWrite = peek.data?.status === 'missing' && peek.data.writable
  // A peek asked again that failed leaves a writing under way alone.
  if (peek.error && !toWrite) return failure(peek.error)
  if (toWrite && write.error) return failure(write.error)
  if (toWrite && write.isPending) return { kind: 'writing' }
  const result = toWrite ? write.data : peek.data
  switch (result?.status) {
    case 'sheet':
      return { kind: 'document' }
    case 'missing':
    case 'premium-required':
      return { kind: 'not-yet', paywall: premiumVisible }
    case 'daily-limit':
      return { kind: 'daily-limit' }
    case 'unavailable':
      return { kind: 'unavailable' }
    case 'busy':
      return { kind: 'busy' }
    // The writing waits for another request; an answer saying so on its own has failed.
    default:
      return { kind: 'failed', offline: false }
  }
}

function failure(error: unknown): StudyDocumentView {
  const code = error instanceof Error ? error.message : ''
  if (code === 'SIGN_IN_REQUIRED') return { kind: 'sign-in' }
  return { kind: 'failed', offline: code === 'OFFLINE' }
}
