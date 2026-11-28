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

/** What the service answered for a passage, as the sheet shows it. */
export type VerseSheetResult =
  | { status: 'sheet'; sheet: VerseSheet; cached: boolean }
  /** No sheet is stored yet, and writing one is Premium's. */
  | { status: 'premium-required' }
  /** Premium wrote as many new sheets as a day allows. */
  | { status: 'daily-limit' }
  /** The answer check refused the sheet of this passage, or no sheet could be written. */
  | { status: 'unavailable' }
  /** Another reader's request is writing it: ask again in a few seconds. */
  | { status: 'in-progress' }

/** The codes of a refusal and what the sheet makes of them. */
const REFUSALS: Record<string, VerseSheetResult['status']> = {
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
}

/**
 * Asks the study assistant's service for the sheet of a passage. A stored sheet comes back at
 * once and costs nothing; a missing one is written (5 to 20 seconds) for Premium. Throws
 * SIGN_IN_REQUIRED, AI_UNAVAILABLE or SHEET_FAILED.
 */
export async function fetchVerseSheet(
  range: VerseSheetRange,
  language: VerseSheetLanguage,
  signal: AbortSignal
): Promise<VerseSheetResult> {
  const base = process.env.EXPO_PUBLIC_AI_API_URL,
    user = getCurrentAuthUser()
  if (!base) throw new Error('AI_UNAVAILABLE')
  if (!user || user.isAnonymous) throw new Error('SIGN_IN_REQUIRED')
  const auth = await assistantAuthHeaders(user)
  const deadline = withDeadline(signal, 60000)
  const response = await expoFetch(`${base.replace(/\/$/, '')}/v1/study-assistant/verse-sheet`, {
    method: 'POST',
    signal: deadline.signal,
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...range, language }),
  }).finally(deadline.clear)
  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null
  if (response.ok)
    return { status: 'sheet', sheet: parseVerseSheet(body?.sheet), cached: body?.cached === true }
  if (response.status === 401) throw new Error('SIGN_IN_REQUIRED')
  if (response.status === 403 && body?.code === 'BETA_ACCESS_REQUIRED')
    throw new Error('AI_UNAVAILABLE')
  // A daily limit without any free sheet is an account without Premium whose questions are
  // spent: it too comes down to the paywall. Premium's own cap names its sheets.
  const quota = body?.quota as { sheets?: { limit?: unknown } } | undefined
  if (body?.code === 'DAILY_LIMIT' && quota?.sheets?.limit === 0)
    return { status: 'premium-required' }
  const status = typeof body?.code === 'string' ? REFUSALS[body.code] : undefined
  if (status === 'sheet' || !status) throw new Error('SHEET_FAILED')
  return { status } as VerseSheetResult
}

/** The query key of a passage's sheet: what is stored for it does not depend on the reader. */
export const verseSheetQueryKey = (range: VerseSheetRange, language: VerseSheetLanguage) =>
  ['verse-sheet', language, range.book, range.chapter, range.start, range.end] as const
