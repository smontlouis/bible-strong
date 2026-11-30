import { parseChapterIntro, type ChapterIntro } from '@bible-strong/ai-contract/chapter-intro'
import type { VerseSheetLanguage } from '@bible-strong/ai-contract/verse-sheet'
import {
  bibleVersification,
  convertVerse,
  isPsalmTitleVerse,
  lastVerseOfChapter,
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

const introChapters = new Map<string, IntroChapter | undefined>()

/**
 * The `org` chapter whose introduction a chapter of the reader's Bible shows: the one that holds
 * most of its verses, the chapter of its first verse when two hold as many. KJV Malachi 4 shows
 * the introduction of org Malachi 3, KJV Exodus 8 (4 verses in org 7, 28 in org 8) that of org 8.
 */
export function introChapter(
  book: number,
  chapter: number,
  version: string
): IntroChapter | undefined {
  const numbering = bibleVersification(version) ?? 'org'
  const key = `${numbering}:${book}:${chapter}`
  if (introChapters.has(key)) return introChapters.get(key)
  const last = lastVerseOfChapter(numbering, book, chapter) ?? 0
  // Insertion order puts the first verse's chapter first, which wins a tie.
  const counts = new Map<number, number>()
  for (let verse = 1; verse <= last; verse++) {
    const chapters = new Set(
      convertVerse(numbering, 'org', { book, chapter, verse }).verses.flatMap(ref =>
        ref.book === book ? [ref.chapter] : []
      )
    )
    for (const held of chapters) counts.set(held, (counts.get(held) ?? 0) + 1)
  }
  let found: IntroChapter | undefined
  let most = 0
  for (const [held, count] of counts)
    if (count > most) {
      most = count
      found = { book, chapter: held }
    }
  introChapters.set(key, found)
  return found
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

/**
 * The last verse of a moment in the reader's Bible: the verse before the next moment when it
 * begins in the same chapter, else the end of the introduced chapter, as far as it runs in the
 * chapter where the moment begins. A moment of org Exodus 7 that begins at KJV 8:1 ends at 8:4.
 */
export function movementEnd(
  book: number,
  target: IntroChapter,
  place: { chapter: number; verse: number },
  next: { chapter: number; verse: number } | undefined,
  version: string
): number {
  if (next && next.chapter === place.chapter && next.verse > place.verse) return next.verse - 1
  const numbering = bibleVersification(version) ?? 'org'
  const readerLast = lastVerseOfChapter(numbering, book, place.chapter) ?? place.verse
  const orgLast = lastVerseOfChapter('org', book, target.chapter)
  const end = orgLast
    ? convertVerse('org', numbering, { book, chapter: target.chapter, verse: orgLast }).verses.at(
        -1
      )
    : undefined
  const last = !end
    ? readerLast
    : end.chapter === place.chapter
      ? end.verse
      : end.chapter > place.chapter
        ? readerLast
        : place.verse
  return Math.max(place.verse, last)
}
