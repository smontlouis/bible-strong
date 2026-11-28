/**
 * The verse sheet: Strobi's short study of one passage, written once by the study assistant's
 * service and shown identically to every reader of that passage. A request names the passage in
 * the `org` numbering and a language, nothing else; the service reads the text itself.
 */

/** One passage in the `org` numbering, within one chapter. */
export type VerseSheetRange = { book: number; chapter: number; start: number; end: number }
export type VerseSheetLanguage = 'fr' | 'en'

/** The longest passage a sheet covers. */
export const VERSE_SHEET_MAX_VERSES = 15

export type VerseSheetKeyword = {
  /** The Strong identity of the word, as the passage's alignment gives it (G0025, H7462B). */
  code: string
  /** The kind of that identity: strong, estrong, dstrong or ustrong. */
  kind: string
  /** The word of the passage it translates. */
  word: string
  original: string
  transliteration: string
  gloss: string
  /** What the sheet says of the word in this passage. */
  note: string
}

export type VerseSheet = {
  version: string
  range: VerseSheetRange
  language: VerseSheetLanguage
  /** The Bible the sheet was written from. */
  bible: string
  essential: string
  context: string
  keywords: VerseSheetKeyword[]
  /** A question for personal reflection, or null when the passage lends itself to none. */
  reflection: string | null
  model: string
  createdAt: string
}

export type VerseSheetRequest = VerseSheetRange & { language: VerseSheetLanguage }

/** The answer of the service: the sheet, and whether it was already stored. */
export type VerseSheetResponse = { sheet: VerseSheet; cached: boolean }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value)

const text = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max

const whole = (value: unknown, max: number): value is number =>
  Number.isInteger(value) && Number(value) >= 1 && Number(value) <= max

export function isVerseSheetRange(value: unknown): value is VerseSheetRange {
  if (!isRecord(value)) return false
  const { book, chapter, start, end } = value
  return (
    whole(book, 66) &&
    whole(chapter, 150) &&
    whole(start, 176) &&
    whole(end, 176) &&
    end >= start &&
    end - start + 1 <= VERSE_SHEET_MAX_VERSES
  )
}

/** A sheet from the service, bounded field by field; throws INVALID_VERSE_SHEET otherwise. */
export function parseVerseSheet(value: unknown): VerseSheet {
  const fail = (): never => {
    throw new Error('INVALID_VERSE_SHEET')
  }
  if (!isRecord(value)) return fail()
  const range = value.range
  if (!isVerseSheetRange(range)) return fail()
  if (value.language !== 'fr' && value.language !== 'en') return fail()
  if (
    !text(value.version, 40) ||
    !text(value.bible, 40) ||
    !text(value.essential, 1000) ||
    !text(value.context, 1200) ||
    !text(value.model, 120) ||
    !text(value.createdAt, 40)
  )
    return fail()
  if (value.reflection !== null && !text(value.reflection, 400)) return fail()
  if (!Array.isArray(value.keywords) || value.keywords.length > 3) return fail()
  const keywords = value.keywords.map(item => {
    if (!isRecord(item)) return fail()
    const { code, kind, word, original, transliteration, gloss, note } = item
    if (
      !text(code, 12) ||
      !/^[GH]\d{1,5}[A-Za-z]?$/.test(code) ||
      !text(kind, 12) ||
      !text(word, 80) ||
      !text(original, 80) ||
      typeof transliteration !== 'string' ||
      transliteration.length > 80 ||
      typeof gloss !== 'string' ||
      gloss.length > 200 ||
      !text(note, 400)
    )
      return fail()
    return { code, kind, word, original, transliteration, gloss, note }
  })
  return {
    version: value.version as string,
    range: { book: range.book, chapter: range.chapter, start: range.start, end: range.end },
    language: value.language,
    bible: value.bible as string,
    essential: value.essential as string,
    context: value.context as string,
    keywords,
    reflection: (value.reflection as string | null) ?? null,
    model: value.model as string,
    createdAt: value.createdAt as string,
  }
}
