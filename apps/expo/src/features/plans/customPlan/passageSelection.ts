/** What the taps of the passage picker have chosen so far. */
import type { WordTable } from './generator'
import { chapterRange, isWholeChapters, type PassageRange } from './passages'

/** Two ends of a selection, tapped one after the other; the second is missing at first. */
export type Ends = { first?: number; last?: number }

export type Selection = {
  book?: number
  chapters: Ends
  /** The verses of the one chapter chosen are on screen, instead of the chapters. */
  inVerses: boolean
  verses: Ends
  /** The passage the picker opened on, kept as it is until a tap changes it: its ends may be
   * verses of two chapters, which the taps cannot say. */
  opened?: PassageRange
}

export const EMPTY_SELECTION: Selection = { chapters: {}, inVerses: false, verses: {} }

export const ordered = ({ first, last = first }: Ends) =>
  first === undefined || last === undefined
    ? undefined
    : { from: Math.min(first, last), to: Math.max(first, last) }

/** The first tap starts a selection, the second ends it, the next one starts afresh. */
export const tapped = ({ first, last }: Ends, number: number): Ends =>
  first === undefined || last !== undefined
    ? { first: number }
    : first === number
      ? {}
      : { first, last: number }

export const selectionOf = (words: WordTable, range: PassageRange): Selection => {
  const { book, startChapter, startVerse, endChapter, endVerse } = range
  const oneChapter = startChapter === endChapter
  const inVerses = oneChapter && !isWholeChapters(words, range)
  return {
    book,
    chapters: oneChapter ? { first: startChapter } : { first: startChapter, last: endChapter },
    inVerses,
    verses: inVerses ? { first: startVerse, last: endVerse } : {},
    opened: range,
  }
}

export const changedSelection = (selection: Selection, next: Partial<Selection>): Selection => ({
  ...selection,
  opened: undefined,
  ...next,
})

export const selectedRange = (words: WordTable, selection: Selection): PassageRange | undefined => {
  const { book, opened } = selection
  if (opened) return opened
  const chapters = ordered(selection.chapters)
  if (!book || !chapters) return undefined
  const range = chapterRange(words, book, chapters.from, chapters.to)
  const verses = selection.inVerses ? ordered(selection.verses) : undefined
  return verses ? { ...range, startVerse: verses.from, endVerse: verses.to } : range
}
