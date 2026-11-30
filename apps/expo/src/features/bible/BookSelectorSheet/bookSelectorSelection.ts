import type { Book } from '~assets/bible_versions/books-desc'
import type { BibleTabActions } from 'src/state/tabs'

type ChapterSelectionActions = Pick<
  BibleTabActions,
  'setTempSelectedBook' | 'setTempSelectedChapter' | 'setTempSelectedVerse' | 'validateTempSelected'
>

interface ChapterSelection {
  book: Book
  chapter: number
}

interface ChapterSelectionDependencies {
  actions: ChapterSelectionActions
  hasVerses: boolean
  dismissBookSelector: () => void
  presentVerseSelector: () => void
  setVerseSelectorBook: (book: Book) => void
  setVerseSelectorChapter: (chapter: number) => void
}

export const applyBookChapterSelection = (
  { book, chapter }: ChapterSelection,
  {
    actions,
    hasVerses,
    dismissBookSelector,
    presentVerseSelector,
    setVerseSelectorBook,
    setVerseSelectorChapter,
  }: ChapterSelectionDependencies
) => {
  if (hasVerses) {
    setVerseSelectorBook(book)
    setVerseSelectorChapter(chapter)
    actions.setTempSelectedBook(book)
    actions.setTempSelectedChapter(chapter)
    presentVerseSelector()
    return
  }

  actions.setTempSelectedBook(book)
  actions.setTempSelectedChapter(chapter)
  actions.setTempSelectedVerse(1)
  dismissBookSelector()
  actions.validateTempSelected()
}

type BookIntroductionSelectionActions = Pick<
  BibleTabActions,
  'setTempSelectedBook' | 'setTempSelectedBookIntro' | 'validateTempSelected'
>

/** The « i » before the chapters opens the book's introduction, verses or not (ADR-0121). */
export const applyBookIntroductionSelection = (
  book: Book,
  actions: BookIntroductionSelectionActions
) => {
  actions.setTempSelectedBook(book)
  actions.setTempSelectedBookIntro()
  actions.validateTempSelected()
}

export type ChapterTile =
  | { kind: 'introduction'; selected: boolean }
  | { kind: 'chapter'; chapter: number; selected: boolean }

/**
 * The tiles of a book in the selector: with `bookIntroductions`, the introduction of one of the 66
 * books comes first, selected while the reader shows it rather than its first chapter.
 */
export const getChapterTiles = ({
  book,
  chapters,
  reading,
  bookIntroductions = false,
}: {
  book: Pick<Book, 'Numero'>
  chapters: readonly number[]
  reading: { bookNumber: number; chapter: number; bookIntro: boolean }
  bookIntroductions?: boolean
}): ChapterTile[] => {
  const isReadBook = reading.bookNumber === book.Numero
  return [
    ...(bookIntroductions && book.Numero >= 1 && book.Numero <= 66
      ? [{ kind: 'introduction' as const, selected: isReadBook && reading.bookIntro }]
      : []),
    ...chapters.map(chapter => ({
      kind: 'chapter' as const,
      chapter,
      selected: isReadBook && !reading.bookIntro && chapter === reading.chapter,
    })),
  ]
}
