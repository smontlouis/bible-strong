/**
 * The chapter introduction: what Strobi says before one chapter is read, written once by the
 * study assistant's service and shown identically to every reader of that chapter. A request
 * names the chapter in the `org` numbering and a language, nothing else.
 */
import type { VerseSheetLanguage } from './verseSheet'

/** A moment of the chapter: the `org` verse it begins at, its name, what happens there. */
export type ChapterIntroMovement = { start: number; title: string; summary: string }

/** A word of the original text a point to look at is about. */
export type ChapterIntroKeyword = {
  code: string
  kind: string
  word: string
  original: string
  transliteration: string
  gloss: string
}

export type ChapterIntro = {
  version: string
  book: number
  /** The chapter in the `org` numbering. */
  chapter: number
  language: VerseSheetLanguage
  /** The Bible the introduction was written from. */
  bible: string
  /** Where the chapter stands in its book. */
  before: string
  movements: ChapterIntroMovement[]
  /** Two or three things to look at closely, some about a word of the original text. */
  notice: { text: string; keyword: ChapterIntroKeyword | null }[]
  /** A question for personal reflection, or null when the chapter lends itself to none. */
  reflection: string | null
  model: string
  createdAt: string
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value)

const text = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max

const whole = (value: unknown, min: number, max: number): value is number =>
  Number.isInteger(value) && Number(value) >= min && Number(value) <= max

/** An introduction from the service, bounded field by field; throws INVALID_CHAPTER_INTRO otherwise. */
export function parseChapterIntro(value: unknown): ChapterIntro {
  const fail = (): never => {
    throw new Error('INVALID_CHAPTER_INTRO')
  }
  if (!isRecord(value)) return fail()
  if (!whole(value.book, 1, 66) || !whole(value.chapter, 1, 150)) return fail()
  if (value.language !== 'fr' && value.language !== 'en') return fail()
  if (
    !text(value.version, 40) ||
    !text(value.bible, 40) ||
    !text(value.before, 800) ||
    !text(value.model, 120) ||
    !text(value.createdAt, 40)
  )
    return fail()
  if (value.reflection !== null && !text(value.reflection, 400)) return fail()
  if (!Array.isArray(value.movements) || !value.movements.length || value.movements.length > 6) return fail()
  const movements = value.movements.map(item => {
    if (!isRecord(item) || !whole(item.start, 0, 176) || !text(item.title, 120) || !text(item.summary, 400))
      return fail()
    return { start: item.start as number, title: item.title as string, summary: item.summary as string }
  })
  if (!Array.isArray(value.notice) || !value.notice.length || value.notice.length > 3) return fail()
  const notice = value.notice.map(item => {
    if (!isRecord(item) || !text(item.text, 400)) return fail()
    const card = item.keyword
    if (card === null) return { text: item.text as string, keyword: null }
    if (!isRecord(card)) return fail()
    const { code, kind, word, original, transliteration, gloss } = card
    if (
      !text(code, 12) ||
      !/^[GH]\d{1,5}[A-Za-z]?$/.test(code) ||
      !text(kind, 12) ||
      !text(word, 80) ||
      !text(original, 80) ||
      typeof transliteration !== 'string' ||
      transliteration.length > 160 ||
      typeof gloss !== 'string' ||
      gloss.length > 200
    )
      return fail()
    return { text: item.text as string, keyword: { code, kind, word, original, transliteration, gloss } }
  })
  return {
    version: value.version as string,
    book: value.book as number,
    chapter: value.chapter as number,
    language: value.language,
    bible: value.bible as string,
    before: value.before as string,
    movements,
    notice,
    reflection: (value.reflection as string | null) ?? null,
    model: value.model as string,
    createdAt: value.createdAt as string,
  }
}
