/* eslint-disable import/first */

jest.mock('~helpers/biblesDb', () => ({}))
jest.mock('~helpers/sqlite', () => ({}))
jest.mock('~helpers/bibleVersions', () => ({ getBibleVersionCanonId: () => 'protestant-66' }))
jest.mock('~helpers/bibleColumnTextModes', () => ({}))
jest.mock('../bibleSelectionVersion', () => ({}))

import { getBook } from '~helpers/bibleBookCatalog'
import { getAdjacentChapter, isBookIntroduction, openAdjacentChapter } from '../bibleTabRecipes'
import type { BibleTab } from '../tabs'

const at = (book: number, chapter: number, bookIntro = false) => ({
  selectedVersion: 'LSG' as const,
  selectedBook: getBook(book)!,
  selectedChapter: chapter,
  ...(bookIntro ? { bookIntro: true } : {}),
})

const shown = (location: ReturnType<typeof getAdjacentChapter>) =>
  location && `${location.book.Numero}:${location.chapter}${location.bookIntro ? ':intro' : ''}`

const on = { bookIntroductions: true }

describe('book introductions between books (ADR-0121)', () => {
  it('goes from Luke 24 to the introduction of John, then to John 1', () => {
    expect(shown(getAdjacentChapter(at(42, 24), 'next', undefined, on))).toBe('43:1:intro')
    expect(shown(getAdjacentChapter(at(43, 1, true), 'next', undefined, on))).toBe('43:1')
  })

  it('comes back from John 1 to its introduction, then to Luke 24', () => {
    expect(shown(getAdjacentChapter(at(43, 1), 'previous', undefined, on))).toBe('43:1:intro')
    expect(shown(getAdjacentChapter(at(43, 1, true), 'previous', undefined, on))).toBe('42:24')
  })

  it('opens Genesis with its introduction and stops there', () => {
    expect(shown(getAdjacentChapter(at(1, 1), 'previous', undefined, on))).toBe('1:1:intro')
    expect(getAdjacentChapter(at(1, 1, true), 'previous', undefined, on)).toBeUndefined()
  })

  it('stays within a book from chapter to chapter', () => {
    expect(shown(getAdjacentChapter(at(43, 3), 'next', undefined, on))).toBe('43:4')
    expect(shown(getAdjacentChapter(at(43, 3), 'previous', undefined, on))).toBe('43:2')
  })

  it('skips the introductions when they are off, and leaves one shown anyway', () => {
    expect(shown(getAdjacentChapter(at(42, 24), 'next'))).toBe('43:1')
    expect(shown(getAdjacentChapter(at(43, 1), 'previous'))).toBe('42:24')
    expect(shown(getAdjacentChapter(at(43, 1, true), 'next'))).toBe('43:1')
  })

  it('holds an introduction only on the first chapter of its book', () => {
    // A tab moved to John 5 by a build without introductions keeps the flag it had.
    expect(isBookIntroduction(at(43, 5, true))).toBe(false)
    expect(isBookIntroduction(at(43, 1, true))).toBe(true)
    expect(shown(getAdjacentChapter(at(43, 5, true), 'next', undefined, on))).toBe('43:6')
    expect(shown(getAdjacentChapter(at(43, 5, true), 'previous', undefined, on))).toBe('43:4')
  })

  it('opens a position with or without the introduction, and clears it on the next chapter', () => {
    const data = {
      ...at(42, 24),
      selectedVerse: 1,
      temp: { selectedBook: getBook(42)!, selectedChapter: 24, selectedVerse: 1 },
    } as unknown as BibleTab['data']
    openAdjacentChapter(data, { book: getBook(43)!, chapter: 1, bookIntro: true })
    expect(isBookIntroduction(data)).toBe(true)
    expect(data.temp.bookIntro).toBe(true)
    openAdjacentChapter(data, { book: getBook(43)!, chapter: 1 })
    expect(isBookIntroduction(data)).toBe(false)
    expect(data.temp.bookIntro).toBeUndefined()
  })
})
