import { bibleBookName } from '../bible/bibleBooks'
import type { BibleReference } from '../resources/editorialLinks'

const REFERENCE = /^(.+?) (\d+)(?::(\d+)(?:-(?:(\d+):)?(\d+))?)?(?: \D+ .+)?$/u
const LAST_BOOK = 66
const PSALMS = 19

// One psalm is quoted as `Psalm 23`, in the book of Psalms.
const booksByName = new Map([
  ...Array.from({ length: LAST_BOOK }, (_, at) => [bibleBookName(at + 1, 'en'), at + 1] as const),
  ['Psalm', PSALMS] as const,
])

/**
 * Where a story is told, from its reference in English: `Genesis 4:1-16`, `Genesis 1:1-2:3` or
 * `1 Samuel 17`. A reference that leaves its chapter gives the chapter it starts in.
 */
export const parseKidsReference = (reference: string): BibleReference | undefined => {
  const match = REFERENCE.exec(reference)
  const book = match && booksByName.get(match[1]!)
  if (!match || !book) return undefined
  const [, , chapter, verse, otherChapter, endVerse] = match
  const within = verse !== undefined && endVerse !== undefined && otherChapter === undefined
  return {
    book,
    chapter: Number(chapter),
    ...(within ? { verse: Number(verse), endVerse: Number(endVerse) } : {}),
  }
}

/** The chapters a reference covers, from the first to the last. */
export const kidsReferenceChapters = (
  reference: string
): { book: number; chapters: number[] } | undefined => {
  const start = parseKidsReference(reference)
  if (!start) return undefined
  const last = Number(REFERENCE.exec(reference)?.[4] ?? start.chapter)
  return {
    book: start.book,
    chapters: Array.from(
      { length: Math.max(1, last - start.chapter + 1) },
      (_, at) => start.chapter + at
    ),
  }
}
