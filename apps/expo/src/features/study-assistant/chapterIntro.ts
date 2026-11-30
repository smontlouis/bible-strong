import { parseChapterIntro, type ChapterIntro } from '@bible-strong/ai-contract/chapter-intro'
import type { VerseSheetLanguage } from '@bible-strong/ai-contract/verse-sheet'
import {
  bibleVersification,
  convertVerse,
  isPsalmTitleVerse,
} from '@bible-strong/resource-domain/versification'
import { loadInstalledChapterIntro } from '~features/resources/chapterIntroductionsLocal'
import { fetchStudyDocument, type StudyDocumentKind, type StudyDocumentResult } from './verseSheet'

/** A chapter in the `org` numbering, which every Bible's introduction is stored under. */
export type IntroChapter = { book: number; chapter: number }

/** The parts of an introduction being written, as far as Strobi has written them. */
export type ChapterIntroDraft = {
  before?: string
  movements?: { start: number; title: string; summary?: string }[]
  notice?: string[]
  reflection?: string
}

const string = (value: unknown) => (typeof value === 'string' && value ? value : undefined)

const CHAPTER_INTRO: StudyDocumentKind<ChapterIntro, ChapterIntroDraft> = {
  path: '/v1/study-assistant/chapter-intro',
  field: 'intro',
  parse: parseChapterIntro,
  readDraft: value => {
    if (!value || typeof value !== 'object') return null
    const input = value as Record<string, unknown>
    const draft: ChapterIntroDraft = {}
    if (string(input.before)) draft.before = string(input.before)
    if (Array.isArray(input.movements))
      draft.movements = input.movements.flatMap(item =>
        item && typeof item.start === 'number' && string(item.title)
          ? [
              {
                start: item.start,
                title: item.title,
                ...(string(item.summary) ? { summary: item.summary } : {}),
              },
            ]
          : []
      )
    if (Array.isArray(input.notice)) draft.notice = input.notice.filter(item => string(item))
    if (string(input.reflection)) draft.reflection = string(input.reflection)
    return draft
  },
}

/**
 * Asks for the introduction of a chapter, as `fetchVerseSheet` asks for a sheet: a stored one at
 * once, a peek, or a missing one written for Premium and streamed to `onDraft`.
 */
export const fetchChapterIntro = async (
  { book, chapter }: IntroChapter,
  language: VerseSheetLanguage,
  signal: AbortSignal,
  options: { peek?: boolean; onDraft?: (draft: ChapterIntroDraft | null) => void } = {}
): Promise<StudyDocumentResult<ChapterIntro>> => {
  // The installed copy first (ADR-0122): every chapter is introduced there, offline as online.
  const installed = await loadInstalledChapterIntro(book, chapter, language)
  if (installed) return { status: 'sheet', sheet: installed, cached: true }
  return fetchStudyDocument(CHAPTER_INTRO, { book, chapter, language }, signal, options)
}

export const chapterIntroQueryKey = (
  { book, chapter }: IntroChapter,
  language: VerseSheetLanguage
) => ['chapter-intro', language, book, chapter] as const

export const chapterIntroWriteKey = (target: IntroChapter, language: VerseSheetLanguage) =>
  [...chapterIntroQueryKey(target, language), 'write'] as const

/**
 * The `org` chapter whose introduction a chapter of the reader's Bible shows: the one its first
 * verse belongs to. KJV Malachi 4 shows the introduction of org Malachi 3.
 */
export function introChapter(
  book: number,
  chapter: number,
  version: string
): IntroChapter | undefined {
  const numbering = bibleVersification(version) ?? 'org'
  const first = convertVerse(numbering, 'org', { book, chapter, verse: 1 }).verses[0]
  return first ? { book, chapter: first.chapter } : undefined
}

/**
 * Where a moment of the introduction begins in the reader's Bible: its verse, and the label it
 * shows — « 4 » in the chapter read, « 4:1 » in another chapter of that Bible. A psalm heading
 * that the reader's Bible does not number shows as its first verse.
 */
export function movementPlace(
  book: number,
  target: IntroChapter,
  start: number,
  version: string,
  readerChapter: number
): { chapter: number; verse: number; label: string } | undefined {
  const numbering = bibleVersification(version) ?? 'org'
  let verse = start
  let place = convertVerse('org', numbering, { book, chapter: target.chapter, verse }).verses[0]
  while (!place && isPsalmTitleVerse({ book, chapter: target.chapter, verse }) && verse < 3) {
    verse++
    place = convertVerse('org', numbering, { book, chapter: target.chapter, verse }).verses[0]
  }
  if (!place) return undefined
  return {
    chapter: place.chapter,
    verse: place.verse,
    label:
      place.chapter === readerChapter ? String(place.verse) : `${place.chapter}:${place.verse}`,
  }
}
