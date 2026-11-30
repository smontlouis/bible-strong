import books from '~assets/bible_versions/books-desc'
import {
  applyBookChapterSelection,
  applyBookIntroductionSelection,
  getChapterTiles,
} from '../bookSelectorSelection'

const genesis = books.find(book => book.Numero === 1)!
const psalms = books.find(book => book.Numero === 19)!

const createDependencies = () => ({
  actions: {
    setTempSelectedBook: jest.fn(),
    setTempSelectedChapter: jest.fn(),
    setTempSelectedVerse: jest.fn(),
    validateTempSelected: jest.fn(),
  },
  dismissBookSelector: jest.fn(),
  presentVerseSelector: jest.fn(),
  setVerseSelectorBook: jest.fn(),
  setVerseSelectorChapter: jest.fn(),
})

describe('applyBookChapterSelection', () => {
  it('keeps without-verses navigation semantics for the final Genesis chapter', () => {
    const dependencies = createDependencies()

    applyBookChapterSelection({ book: genesis, chapter: 50 }, { hasVerses: false, ...dependencies })

    expect(dependencies.actions.setTempSelectedBook).toHaveBeenCalledWith(genesis)
    expect(dependencies.actions.setTempSelectedChapter).toHaveBeenCalledWith(50)
    expect(dependencies.actions.setTempSelectedVerse).toHaveBeenCalledWith(1)
    expect(dependencies.actions.validateTempSelected).toHaveBeenCalledTimes(1)
    expect(dependencies.dismissBookSelector).toHaveBeenCalledTimes(1)
    expect(dependencies.setVerseSelectorBook).not.toHaveBeenCalled()
    expect(dependencies.setVerseSelectorChapter).not.toHaveBeenCalled()
    expect(dependencies.presentVerseSelector).not.toHaveBeenCalled()
  })

  it('keeps with-verses navigation semantics for the final Psalm', () => {
    const dependencies = createDependencies()

    applyBookChapterSelection({ book: psalms, chapter: 150 }, { hasVerses: true, ...dependencies })

    expect(dependencies.setVerseSelectorBook).toHaveBeenCalledWith(psalms)
    expect(dependencies.setVerseSelectorChapter).toHaveBeenCalledWith(150)
    expect(dependencies.actions.setTempSelectedBook).toHaveBeenCalledWith(psalms)
    expect(dependencies.actions.setTempSelectedChapter).toHaveBeenCalledWith(150)
    expect(dependencies.presentVerseSelector).toHaveBeenCalledTimes(1)
    expect(dependencies.actions.setTempSelectedVerse).not.toHaveBeenCalled()
    expect(dependencies.actions.validateTempSelected).not.toHaveBeenCalled()
    expect(dependencies.dismissBookSelector).not.toHaveBeenCalled()
  })
})

describe('the introduction of a book in the selector (ADR-0121)', () => {
  const john = books.find(book => book.Numero === 43)!
  const reading = (bookIntro: boolean) => ({ bookNumber: 43, chapter: 1, bookIntro })

  it('opens the introduction of the chosen book, without asking for a verse', () => {
    const calls: string[] = []
    const actions = {
      setTempSelectedBook: jest.fn(() => calls.push('book')),
      setTempSelectedBookIntro: jest.fn(() => calls.push('introduction')),
      validateTempSelected: jest.fn(() => calls.push('validate')),
    }

    applyBookIntroductionSelection(john, actions)

    expect(actions.setTempSelectedBook).toHaveBeenCalledWith(john)
    expect(calls).toEqual(['book', 'introduction', 'validate'])
  })

  it('comes before the chapters, selected while the reader shows it', () => {
    const tiles = getChapterTiles({
      book: john,
      chapters: [1, 2],
      reading: reading(true),
      bookIntroductions: true,
    })

    expect(tiles).toEqual([
      { kind: 'introduction', selected: true },
      { kind: 'chapter', chapter: 1, selected: false },
      { kind: 'chapter', chapter: 2, selected: false },
    ])
    expect(
      getChapterTiles({
        book: john,
        chapters: [1],
        reading: reading(false),
        bookIntroductions: true,
      })
    ).toEqual([
      { kind: 'introduction', selected: false },
      { kind: 'chapter', chapter: 1, selected: true },
    ])
  })

  it('is not offered without introductions, nor outside the 66 books', () => {
    expect(getChapterTiles({ book: john, chapters: [1], reading: reading(false) })).toEqual([
      { kind: 'chapter', chapter: 1, selected: true },
    ])
    expect(
      getChapterTiles({
        book: { Numero: 67 },
        chapters: [1],
        reading: reading(false),
        bookIntroductions: true,
      }).map(tile => tile.kind)
    ).toEqual(['chapter'])
  })
})
