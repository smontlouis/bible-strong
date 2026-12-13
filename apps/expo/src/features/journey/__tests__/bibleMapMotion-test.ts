import books from '~assets/bible_versions/books-desc'
import en from '../../../../i18n/locales/en/translation_book.json'

import { layoutBibleMap, type MapSection } from '../bibleMapLayout'
import {
  lettersOf,
  matchLetters,
  morphName,
  planMotion,
  WAVE,
  waveProgress,
} from '../bibleMapMotion'
import { bookAbbreviation } from '../bookAbbreviations'

describe('matchLetters', () => {
  it('finds the short name’s letters in the full one, in order, accents and case aside', () => {
    expect(matchLetters('Gn', 'Genèse')).toEqual([0, 2])
    expect(matchLetters('Né', 'Néhémie')).toEqual([0, 1])
    expect(matchLetters('Ec', 'Ecclésiaste')).toEqual([0, 1])
    expect(matchLetters('1R', '1 Rois')).toEqual([0, 2])
  })

  it('leaves a letter the full name lacks, and never matches a space', () => {
    expect(matchLetters('Xy', 'Genèse')).toEqual([-1, -1])
    expect(matchLetters('1 R', '1 Rois')).toEqual([0, -1, 2])
  })

  it('finds every letter of the 66 short names in their book’s name, in French and in English', () => {
    const names = { fr: (name: string) => name, en: (name: string) => en[name as keyof typeof en] }
    for (const [language, nameOf] of Object.entries(names)) {
      for (const book of books.filter(candidate => candidate.Numero <= 66)) {
        const short = bookAbbreviation(book.Numero, language)
        const full = nameOf(book.Nom)
        const missing = Array.from(short).filter(
          (char, index) => char.trim() !== '' && matchLetters(short, full)[index] < 0
        )
        expect({ language, short, full, missing }).toEqual({ language, short, full, missing: [] })
      }
    }
  })
})

describe('morphName', () => {
  const width = () => 10
  it('glides the letters of both, brings in the others in order, lets none go', () => {
    const morph = morphName(lettersOf('Gn', width), lettersOf('Genèse', width))
    expect(morph.moving).toEqual([
      { from: 'G', to: 'G', fromX: 0, toX: 0 },
      { from: 'n', to: 'n', fromX: 10, toX: 20 },
    ])
    expect(morph.entering).toEqual([
      { char: 'e', x: 10, order: 0 },
      { char: 'è', x: 30, order: 1 },
      { char: 's', x: 40, order: 2 },
      { char: 'e', x: 50, order: 3 },
    ])
    expect(morph.leaving).toEqual([])
  })

  it('brings in no space, and lets go a letter the full name lacks', () => {
    const morph = morphName(lettersOf('1Rx', width), lettersOf('1 Rois', width))
    expect(morph.entering.map(letter => letter.char)).toEqual(['o', 'i', 's'])
    expect(morph.leaving).toEqual([{ char: 'x', x: 20 }])
  })
})

describe('waveProgress', () => {
  it('starts every chapter closed and ends every chapter open', () => {
    for (const index of [0, 10, 49]) {
      expect(waveProgress(0, index, 50)).toBe(0)
      expect(waveProgress(1, index, 50)).toBe(1)
    }
  })

  it('lets the first chapters lead and the last follow, by a short wave', () => {
    expect(waveProgress(WAVE, 49, 50)).toBe(0)
    expect(waveProgress(0.5, 0, 50)).toBeGreaterThan(waveProgress(0.5, 25, 50))
    expect(waveProgress(0.5, 25, 50)).toBeGreaterThan(waveProgress(0.5, 49, 50))
    expect(waveProgress(0.5, 0, 1)).toBe(0.5)
  })

  it('never goes back as the book opens', () => {
    for (const index of [0, 7, 49]) {
      let last = 0
      for (let step = 0; step <= 100; step++) {
        const progress = waveProgress(step / 100, index, 50)
        expect(progress).toBeGreaterThanOrEqual(last)
        last = progress
      }
    }
  })
})

describe('planMotion', () => {
  const book = (id: number, chapters: number) => ({
    id,
    read: Array.from({ length: chapters }, (_, index) => index % 2 === 0),
  })
  const sections: MapSection[] = [
    { key: 'old', books: [book(1, 50), book(2, 40), book(3, 27)] },
    { key: 'new', books: [book(40, 28)] },
  ]
  const layout = (openBook?: number) =>
    layoutBibleMap({ sections, width: 400, openBook, hairline: 1 / 3 })

  it('takes each chapter of the opening book from its square to its tile', () => {
    const from = layout()
    const to = layout(2)
    const plan = planMotion(from, to)
    expect(plan.books).toHaveLength(1)
    const [exodus] = plan.books
    expect(exodus.opening).toBe(true)
    expect(exodus.cells).toHaveLength(40)
    const square = from.sections[0].lines[1].squares[12]
    const tile = to.sections[0].lines[1].tiles[12]
    expect(exodus.cells[12]).toEqual({
      closed: { x: square.x, y: square.y, width: square.size, height: square.size },
      open: { x: tile.x, y: tile.y, width: tile.width, height: tile.height },
      read: true,
      chapter: 13,
    })
  })

  it('folds the rules onto the closed line’s edges: the one above on its top, below on its bottom', () => {
    const closed = layout().sections[0].lines[1].hit
    const [exodus] = planMotion(layout(), layout(2)).books
    expect(exodus.rules.map(rule => rule.closedY)).toEqual([closed.y, closed.y + closed.height])
  })

  it('pushes the books under the opening one by the room it takes, and leaves those above', () => {
    const from = layout()
    const to = layout(2)
    const { groups } = planMotion(from, to)
    const ids = (lines: { book: { id: number } }[]) => lines.map(line => line.book.id)
    const still = groups.find(group => group.shift === 0)
    expect(ids(still?.lines ?? [])).toEqual([1])
    const pushed = groups.filter(group => group.shift !== 0)
    expect(pushed.flatMap(group => ids(group.lines))).toEqual([3, 40])
    const room = to.sections[0].lines[2].hit.y - from.sections[0].lines[2].hit.y
    expect(pushed[0].shift).toBeCloseTo(-room)
  })

  it('closes one book and opens another in the same move', () => {
    const plan = planMotion(layout(1), layout(3))
    expect(plan.books.map(book => [book.book, book.opening])).toEqual([
      [1, false],
      [3, true],
    ])
    expect(plan.groups.flatMap(group => group.lines.map(line => line.book.id))).toEqual([2, 40])
  })
})
