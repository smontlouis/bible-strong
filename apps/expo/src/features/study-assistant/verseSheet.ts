import {
  bibleVersification,
  parseVerseKey,
  passageKeyRange,
} from '@bible-strong/resource-domain/versification'
import {
  parseVerseSheet,
  VERSE_SHEET_MAX_VERSES,
  type VerseSheet,
  type VerseSheetLanguage,
  type VerseSheetRange,
} from '@bible-strong/ai-contract/verse-sheet'
import { fetch as expoFetch } from 'expo/fetch'
import { getCurrentAuthUser } from '~helpers/firebaseAuthRuntime'
import { assistantAuthHeaders } from './assistantAuthHeaders'
import { withDeadline } from './client'

/**
 * The passage a verse sheet covers for verses of the reader's focus: from the first to the last,
 * in the `org` numbering every Bible's sheet is stored under (a Psalm title left out). Undefined
 * when the verses are not of one chapter, when the passage spreads over two chapters in `org`, or
 * when it holds more than 15 verses.
 */
export function verseSheetRange(verseKeys: string[], version: string): VerseSheetRange | undefined {
  const refs = verseKeys.flatMap(key => {
    const ref = parseVerseKey(key)
    return ref ? [ref] : []
  })
  if (!refs.length || refs.length !== verseKeys.length) return undefined
  const { book, chapter } = refs[0]
  if (refs.some(ref => ref.book !== book || ref.chapter !== chapter)) return undefined
  const verses = refs.map(ref => ref.verse)
  const range = passageKeyRange(bibleVersification(version) ?? 'org', {
    start: { book, chapter, verse: Math.min(...verses) },
    end: { book, chapter, verse: Math.max(...verses) },
  })
  if (!range || range.start.chapter !== range.end.chapter) return undefined
  const sheet = {
    book: range.start.book,
    chapter: range.start.chapter,
    start: Math.max(1, range.start.verse),
    end: range.end.verse,
  }
  return sheet.end >= sheet.start && sheet.end - sheet.start + 1 <= VERSE_SHEET_MAX_VERSES
    ? sheet
    : undefined
}

/** The sheets are written in French and in English; any other language reads the English one. */
export const verseSheetLanguage = (language: string): VerseSheetLanguage =>
  language.startsWith('fr') ? 'fr' : 'en'

/**
 * What the service answered for a document Strobi writes once for every reader (a verse sheet, a
 * chapter introduction), as its sheet shows it.
 */
export type StudyDocumentResult<D> =
  | { status: 'sheet'; sheet: D; cached: boolean }
  /** A peek found no stored sheet; `writable` when one would be written for this reader. */
  | { status: 'missing'; writable: boolean }
  /** No sheet is stored yet, and writing one is Premium's. */
  | { status: 'premium-required' }
  /** Premium wrote as many new sheets as a day allows. */
  | { status: 'daily-limit' }
  /** The answer check refused the sheet of this passage, or no sheet could be written. */
  | { status: 'unavailable' }
  /** Another reader's request is writing it: ask again in a few seconds. */
  | { status: 'in-progress' }
  /** Strobi takes no new writing for the moment (too many requests, its counters unreachable). */
  | { status: 'busy' }

export type VerseSheetResult = StudyDocumentResult<VerseSheet>

/** The codes of a refusal and what the sheet makes of them. */
const REFUSALS: Record<string, StudyDocumentResult<unknown>['status']> = {
  // An account without Premium writes no sheet: the address check and the question it would
  // cost both come down to the paywall.
  QUESTION_REQUIRED: 'premium-required',
  EMAIL_VERIFICATION_REQUIRED: 'premium-required',
  FREE_PAUSED: 'premium-required',
  DAILY_LIMIT: 'daily-limit',
  SHEET_REFUSED: 'unavailable',
  SHEET_UNAVAILABLE: 'unavailable',
  PASSAGE_NOT_FOUND: 'unavailable',
  SHEET_IN_PROGRESS: 'in-progress',
  RATE_LIMITED: 'busy',
  BUDGET_UNAVAILABLE: 'busy',
}

/** The text blocks of a sheet being written, as far as Strobi has written them. */
export type VerseSheetDraft = { essential?: string; context?: string; reflection?: string }

/** A document of the service: its route, its field in the answers, how it and its drafts are read. */
export type StudyDocumentKind<D, Draft> = {
  path: string
  field: 'sheet' | 'intro'
  parse: (value: unknown) => D
  readDraft: (value: unknown) => Draft | null
}

const VERSE_SHEET: StudyDocumentKind<VerseSheet, VerseSheetDraft> = {
  path: '/v1/study-assistant/verse-sheet',
  field: 'sheet',
  parse: parseVerseSheet,
  readDraft: value => {
    if (!value || typeof value !== 'object') return null
    const draft: VerseSheetDraft = {}
    for (const field of ['essential', 'context', 'reflection'] as const) {
      const text = (value as Record<string, unknown>)[field]
      if (typeof text === 'string' && text) draft[field] = text
    }
    return draft
  },
}

/**
 * Asks the study assistant's service for the sheet of a passage. A stored sheet comes back at
 * once and costs nothing. A `peek` stops there: a missing sheet answers whether it would be
 * written for this reader. Otherwise a missing one is written for Premium, its text given to
 * `onDraft` as it comes (null when Strobi starts it again). Throws SIGN_IN_REQUIRED,
 * AI_UNAVAILABLE or SHEET_FAILED.
 */
export const fetchVerseSheet = (
  range: VerseSheetRange,
  language: VerseSheetLanguage,
  signal: AbortSignal,
  options: { peek?: boolean; onDraft?: (draft: VerseSheetDraft | null) => void } = {}
) => fetchStudyDocument(VERSE_SHEET, { ...range, language }, signal, options)

/** Asks for a document Strobi writes once for every reader, as `fetchVerseSheet` says. */
export async function fetchStudyDocument<D, Draft>(
  kind: StudyDocumentKind<D, Draft>,
  request: Record<string, unknown>,
  signal: AbortSignal,
  options: { peek?: boolean; onDraft?: (draft: Draft | null) => void } = {}
): Promise<StudyDocumentResult<D>> {
  const base = process.env.EXPO_PUBLIC_AI_API_URL,
    user = getCurrentAuthUser()
  if (!base) throw new Error('AI_UNAVAILABLE')
  if (!user || user.isAnonymous) throw new Error('SIGN_IN_REQUIRED')
  const auth = await assistantAuthHeaders(user)
  const deadline = withDeadline(signal, options.peek ? 15000 : 90000)
  try {
    const response = await expoFetch(`${base.replace(/\/$/, '')}${kind.path}`, {
      method: 'POST',
      signal: deadline.signal,
      headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify(
        options.peek ? { ...request, peek: true } : { ...request, stream: true }
      ),
    })
    if (response.ok && response.headers.get('content-type')?.includes('text/event-stream'))
      return await readDocumentStream(kind, response.body, options.onDraft)
    return readAnswer(kind, response, (await response.json().catch(() => null)) as Answer)
  } finally {
    deadline.clear()
  }
}

type Answer = Record<string, unknown> | null

/** What a JSON answer of the service says: the document, a missing one, or a refusal. */
function readAnswer<D>(
  kind: StudyDocumentKind<D, unknown>,
  response: { ok: boolean; status: number },
  body: Answer
): StudyDocumentResult<D> {
  if (response.ok && body?.missing === true)
    return { status: 'missing', writable: body.writable === true }
  if (response.ok)
    return { status: 'sheet', sheet: kind.parse(body?.[kind.field]), cached: body?.cached === true }
  if (response.status === 401) throw new Error('SIGN_IN_REQUIRED')
  if (response.status === 403 && body?.code === 'BETA_ACCESS_REQUIRED')
    throw new Error('AI_UNAVAILABLE')
  // A daily limit without any free sheet is an account without Premium whose questions are
  // spent: it too comes down to the paywall. Premium's own cap names its sheets.
  const quota = body?.quota as { sheets?: { limit?: unknown } } | undefined
  if (body?.code === 'DAILY_LIMIT' && quota?.sheets?.limit === 0)
    return { status: 'premium-required' }
  const status = typeof body?.code === 'string' ? REFUSALS[body.code] : undefined
  if (status === 'sheet' || status === 'missing' || !status) throw new Error('SHEET_FAILED')
  return { status }
}

/**
 * Reads a document sent as it is written: `draft` events carry its text so far, then the whole
 * checked document (its field names the event) or `error` why there is none.
 */
async function readDocumentStream<D, Draft>(
  kind: StudyDocumentKind<D, Draft>,
  body: ReadableStream<Uint8Array> | null,
  onDraft?: (draft: Draft | null) => void
): Promise<StudyDocumentResult<D>> {
  if (!body) throw new Error('SHEET_FAILED')
  const reader = body.getReader(),
    decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true })
      let end: number
      while ((end = buffer.indexOf('\n\n')) >= 0) {
        const chunk = buffer.slice(0, end)
        buffer = buffer.slice(end + 2)
        const data = chunk
          .split('\n')
          .filter(line => line.startsWith('data:'))
          .map(line => line.slice(5).replace(/^ /, ''))
          .join('\n')
        if (!data) continue
        const event = JSON.parse(data) as Record<string, any>
        if (event.type === 'draft') onDraft?.(kind.readDraft(event.draft))
        else if (event.type === kind.field || event.type === 'error')
          return readAnswer(
            kind,
            { ok: event.type === kind.field, status: event.type === kind.field ? 200 : 0 },
            event
          )
      }
      if (buffer.length > 200000) throw new Error('SHEET_FAILED')
      if (done) throw new Error('SHEET_FAILED')
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
}

/**
 * The query key of what a peek found for a passage: the stored sheet, the same for every reader,
 * or whether this reader would have it written.
 */
export const verseSheetQueryKey = (range: VerseSheetRange, language: VerseSheetLanguage) =>
  ['verse-sheet', language, range.book, range.chapter, range.start, range.end] as const

/** The query key of a missing sheet being written for this reader. */
export const verseSheetWriteKey = (range: VerseSheetRange, language: VerseSheetLanguage) =>
  [...verseSheetQueryKey(range, language), 'write'] as const

/**
 * How long a peek's answer is used again: a stored sheet never changes; a missing one that would
 * be written for this reader holds a while (the writing finds a sheet stored meanwhile); one that
 * would not is asked again each time, since the reader may have taken Premium since.
 */
export const verseSheetStaleTime = (result: StudyDocumentResult<unknown> | undefined) =>
  result?.status === 'sheet'
    ? Infinity
    : result?.status === 'missing' && result.writable
      ? 30000
      : 0

/** How often a document another request is writing is looked for again, and how many times. */
export const IN_PROGRESS_RETRY_MS = 3000
export const IN_PROGRESS_POLLS = 10

type FetchDocument<D, Draft> = (
  signal: AbortSignal,
  options: { peek?: boolean; onDraft?: (draft: Draft | null) => void }
) => Promise<StudyDocumentResult<D>>

const pause = (milliseconds: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(new Error('ABORTED'))
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', stop)
      resolve()
    }, milliseconds)
    const stop = () => {
      clearTimeout(timer)
      reject(new Error('ABORTED'))
    }
    signal.addEventListener('abort', stop, { once: true })
  })

/**
 * Has a missing document written for this reader: one writing request. When another request is
 * already writing it, a peek (which admits and claims nothing) looks for it every few seconds
 * until it is stored; after the last one the writing failed, and the reader may try again.
 */
export async function writeStudyDocument<D, Draft>(
  fetchDocument: FetchDocument<D, Draft>,
  signal: AbortSignal,
  onDraft?: (draft: Draft | null) => void,
  { pollMs = IN_PROGRESS_RETRY_MS, polls = IN_PROGRESS_POLLS } = {}
): Promise<StudyDocumentResult<D>> {
  const written = await fetchDocument(signal, { onDraft })
  if (written.status !== 'in-progress') return written
  for (let poll = 0; poll < polls; poll++) {
    await pause(pollMs, signal)
    const found = await fetchDocument(signal, { peek: true })
    if (found.status !== 'missing' && found.status !== 'in-progress') return found
  }
  throw new Error('SHEET_FAILED')
}

/**
 * The query of a document being written for this reader. It runs once: neither the app coming
 * back to the foreground nor the network coming back asks for a new writing.
 */
export const studyDocumentWriteQuery = <D>(
  queryKey: readonly unknown[],
  write: (signal: AbortSignal) => Promise<StudyDocumentResult<D>>
) => ({
  queryKey,
  queryFn: ({ signal }: { signal: AbortSignal }) => write(signal),
  retry: false as const,
  staleTime: Infinity,
  gcTime: 0,
  refetchOnWindowFocus: false as const,
  refetchOnReconnect: false as const,
})

/**
 * Shows the drafts of a document being written at most every `delayMs`: the stream sends one for
 * every few words. A restart (null) shows at once.
 */
export function draftBatcher<Draft>(show: (draft: Draft | null) => void, delayMs = 100) {
  let pending: Draft | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  const cancel = () => {
    if (timer !== null) clearTimeout(timer)
    timer = null
  }
  return {
    push: (draft: Draft | null) => {
      if (draft === null) {
        cancel()
        show(null)
        return
      }
      pending = draft
      if (timer === null)
        timer = setTimeout(() => {
          timer = null
          show(pending)
        }, delayMs)
    },
    cancel,
  }
}
