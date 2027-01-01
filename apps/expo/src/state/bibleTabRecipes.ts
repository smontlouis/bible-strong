import type { Book } from '~assets/bible_versions/books-desc'
import { resetParallelColumnTextModes } from '~helpers/bibleColumnTextModes'
import {
  getNextAvailableChapterLocation,
  getPreviousAvailableChapterLocation,
  resolveBibleCoverageCanonId,
} from '~helpers/bibleCoverage'
import type { BibleVersionCoverage } from '~helpers/biblesDb'
import { getBibleVersionCanonId } from '~helpers/bibleVersions'
import { getSelectedVersesVersion, setSelectedVersesVersion } from './bibleSelectionVersion'
import type { BibleContextDisplayMode, BibleTab, VersionCode } from './tabs'

/**
 * Recipes of a Bible tab: changes of its data that `useBibleTabActions` and the Reader intents
 * (ADR-0098) share. Each one changes an Immer draft of the data, or only reads it.
 */
type BibleTabData = BibleTab['data']

export type BibleChapterLocation = { book: Book; chapter: number; bookIntro?: boolean }

/** The books that have an introduction: those of the 66-book canon. */
export const hasBookIntroduction = (book: Pick<Book, 'Numero'>) =>
  book.Numero >= 1 && book.Numero <= 66

/**
 * The reader shows a Book introduction, before the first chapter of its book (ADR-0121). The flag
 * holds only on that first chapter: a build without introductions changes chapter and keeps it.
 */
export const isBookIntroduction = (
  data: Pick<BibleTabData, 'bookIntro' | 'selectedBook' | 'selectedChapter'>
) => data.bookIntro === true && data.selectedChapter === 1 && hasBookIntroduction(data.selectedBook)

export const getBibleContextDisplayMode = (data: {
  contextDisplayMode?: BibleContextDisplayMode
  isReadOnly?: boolean
}): BibleContextDisplayMode =>
  data.contextDisplayMode ?? (data.isReadOnly ? 'focused' : 'fullChapter')

/**
 * The position before or after the one on screen, among the chapters the version holds. With
 * `bookIntroductions`, the introduction of a book stands between the last chapter of the book
 * before and its first chapter: Luke 24, then the introduction of John, then John 1 (ADR-0121).
 * The chapter lists themselves never hold it, so audio goes on from Luke 24 to John 1.
 */
export const getAdjacentChapter = (
  data: Pick<BibleTabData, 'selectedBook' | 'selectedChapter' | 'selectedVersion' | 'bookIntro'>,
  direction: 'previous' | 'next',
  coverage?: BibleVersionCoverage,
  { bookIntroductions = false }: { bookIntroductions?: boolean } = {}
): BibleChapterLocation | undefined => {
  const canonId = resolveBibleCoverageCanonId(
    coverage,
    getBibleVersionCanonId(data.selectedVersion)
  )
  const getLocation =
    direction === 'next' ? getNextAvailableChapterLocation : getPreviousAvailableChapterLocation
  const step = () =>
    getLocation(data.selectedBook, data.selectedChapter, coverage, canonId) ?? undefined
  // On an introduction, its book's first chapter is next; before it comes the book before.
  if (isBookIntroduction(data)) {
    return direction === 'next'
      ? { book: data.selectedBook, chapter: data.selectedChapter }
      : step()
  }
  const target = step()
  if (!bookIntroductions) return target
  const introduction = { book: data.selectedBook, chapter: data.selectedChapter, bookIntro: true }
  if (direction === 'previous') {
    const leavesTheBook = !target || target.book.Numero !== data.selectedBook.Numero
    return leavesTheBook && hasBookIntroduction(data.selectedBook) ? introduction : target
  }
  return target &&
    target.book.Numero !== data.selectedBook.Numero &&
    hasBookIntroduction(target.book)
    ? { ...target, bookIntro: true }
    : target
}

/** A chapter reached from the one before or after opens at its first verse, out of any focus. */
export const openAdjacentChapter = (
  data: BibleTabData,
  { book, chapter, bookIntro }: BibleChapterLocation
) => {
  data.selectedBook = book
  data.selectedChapter = chapter
  data.selectedVerse = 1
  data.focusVerses = undefined
  if (bookIntro) data.bookIntro = true
  else delete data.bookIntro
  data.temp = {
    selectedBook: book,
    selectedChapter: chapter,
    selectedVerse: 1,
    ...(bookIntro ? { bookIntro: true } : {}),
  }
}

/** A parallel column taking a new version starts without any text mode. */
export const setParallelColumnVersion = (
  data: BibleTabData,
  index: number,
  version: VersionCode
) => {
  resetParallelColumnTextModes(data, index, version)
  data.parallelVersions[index] = version
}

/** Without a version, the verse joins the selection in the version it is in. */
export const selectVerse = (data: BibleTabData, verseKey: string, version?: VersionCode) => {
  // A selection stays in one version: a verse of another version starts a new one.
  if (version && version !== getSelectedVersesVersion(data)) {
    data.selectedVerses = {}
    delete data.selectedVersesVersion
    setSelectedVersesVersion(data, version)
  }
  data.selectedVerses[verseKey] = true
}

/** These verses take the place of the whole selection. */
export const selectOnlyVerses = (data: BibleTabData, verseKeys: string[], version: VersionCode) => {
  data.selectedVerses = Object.fromEntries(verseKeys.map(key => [key, true]))
  setSelectedVersesVersion(data, version)
}

export const unselectVerse = (data: BibleTabData, verseKey: string) => {
  delete data.selectedVerses[verseKey]
}

export const clearVerseSelection = (data: BibleTabData) => {
  data.selectedVerses = {}
  delete data.selectedVersesVersion
}
