/**
 * The reader's own passages (« Composer passage par passage »): an ordered list, in which a
 * passage may come back. The recipe keeps it as a short text, `19.2-4,43.3:1-21`, with `;` where
 * the reader starts a new day.
 */
import type { WordTable } from './generator'

/** From one verse to another inside one book; both ends are always known. */
export interface PassageRange {
  book: number
  startChapter: number
  startVerse: number
  endChapter: number
  endVerse: number
}

export const chaptersIn = (words: WordTable, book: number) => words[book]?.length ?? 0

export const versesIn = (words: WordTable, book: number, chapter: number) =>
  words[book]?.[chapter - 1]?.length ?? 0

export const chapterRange = (
  words: WordTable,
  book: number,
  first: number,
  last = first
): PassageRange => ({
  book,
  startChapter: first,
  startVerse: 1,
  endChapter: last,
  endVerse: versesIn(words, book, last),
})

export const bookRange = (words: WordTable, book: number) =>
  chapterRange(words, book, 1, chaptersIn(words, book))

/** The range held to what the book has, or undefined when it has none of it. */
export const boundedRange = (words: WordTable, range: PassageRange): PassageRange | undefined => {
  const { book, startChapter, startVerse } = range
  if (startChapter < 1 || startVerse < 1) return undefined
  const endChapter = Math.min(range.endChapter, chaptersIn(words, book))
  if (startVerse > versesIn(words, book, startChapter) || endChapter < startChapter)
    return undefined
  const last = versesIn(words, book, endChapter)
  const endVerse = endChapter < range.endChapter ? last : Math.min(range.endVerse, last)
  if (endVerse < 1 || (endChapter === startChapter && endVerse < startVerse)) return undefined
  return { book, startChapter, startVerse, endChapter, endVerse }
}

/** The verses the range reads in each of its chapters. */
export const rangeRuns = (words: WordTable, range: PassageRange) =>
  Array.from({ length: range.endChapter - range.startChapter + 1 }, (_, index) => {
    const chapter = range.startChapter + index
    return {
      book: range.book,
      chapter,
      from: chapter === range.startChapter ? range.startVerse : 1,
      to: chapter === range.endChapter ? range.endVerse : versesIn(words, range.book, chapter),
    }
  })

/** Whether the range is made of whole chapters. */
export const isWholeChapters = (words: WordTable, range: PassageRange) =>
  range.startVerse === 1 && range.endVerse >= versesIn(words, range.book, range.endChapter)

export const rangeWords = (words: WordTable, range: PassageRange) =>
  rangeRuns(words, range).reduce(
    (total, { book, chapter, from, to }) =>
      total +
      (words[book]?.[chapter - 1] ?? [])
        .slice(from - 1, to)
        .reduce((inChapter, verse) => inChapter + verse, 0),
    0
  )

const encodeRange = (words: WordTable, range: PassageRange) => {
  const { book, startChapter, startVerse, endChapter, endVerse } = range
  if (isWholeChapters(words, range))
    return startChapter === endChapter
      ? `${book}.${startChapter}`
      : `${book}.${startChapter}-${endChapter}`
  const start = `${book}.${startChapter}:${startVerse}`
  if (startChapter !== endChapter) return `${start}-${endChapter}:${endVerse}`
  return startVerse === endVerse ? start : `${start}-${endVerse}`
}

/** The recipe's text for days of passages; a list to spread is one group. */
export const encodePassages = (words: WordTable, days: readonly (readonly PassageRange[])[]) =>
  days.map(day => day.map(range => encodeRange(words, range)).join(',')).join(';')

const RANGE = /^(\d+)\.(\d+)(?::(\d+))?(?:-(\d+)(?::(\d+))?)?$/

const decodeRange = (words: WordTable, text: string): PassageRange | undefined => {
  const match = RANGE.exec(text)
  if (!match) return undefined
  const [book, startChapter] = [Number(match[1]), Number(match[2])]
  const [verse, end, endVerse] = match
    .slice(3)
    .map(part => (part === undefined ? undefined : Number(part)))
  if (verse === undefined)
    return boundedRange(words, {
      ...chapterRange(words, book, startChapter),
      endChapter: end ?? startChapter,
      endVerse: Infinity,
    })
  const crosses = endVerse !== undefined
  return boundedRange(words, {
    book,
    startChapter,
    startVerse: verse,
    endChapter: crosses ? (end ?? startChapter) : startChapter,
    endVerse: crosses ? endVerse : (end ?? verse),
  })
}

/** What the text holds, by day; a passage no book has, or an empty day, is left out. */
export const decodePassages = (words: WordTable, text: string): PassageRange[][] =>
  text
    .split(';')
    .map(day =>
      day.split(',').flatMap(part => {
        const range = decodeRange(words, part)
        return range ? [range] : []
      })
    )
    .filter(day => day.length)
