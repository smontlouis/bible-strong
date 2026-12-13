import {
  CARD_PADDING,
  CELL,
  CELL_GAP,
  hitBibleMap,
  LABEL_WIDTH,
  layoutBibleMap,
  OPEN_BOTTOM,
  OPEN_HEADER,
  OPEN_SPACING,
  ROW_GAP,
  ROW_PADDING,
  SECTION_GAP,
  TILE,
  TILE_GAP,
  TITLE_HEIGHT,
  type MapSection,
} from '../bibleMapLayout'

const book = (id: number, chapters: number, read: number[] = []) => ({
  id,
  read: Array.from({ length: chapters }, (_, index) => read.includes(index + 1)),
})

// A phone 440 wide less the page's margins: 25 squares to a line, 12 tiles.
const WIDTH = 400
const HAIRLINE = 1 / 3
const sections: MapSection<'old' | 'new'>[] = [
  { key: 'old', books: [book(1, 50, [3, 9]), book(2, 40), book(8, 4, [1, 2, 3, 4])] },
  { key: 'new', books: [book(40, 28), book(57, 1, [1])] },
]
const layout = (openBook?: number) =>
  layoutBibleMap({ sections, width: WIDTH, openBook, hairline: HAIRLINE })

const lineHeight = (squares: number) => {
  const lines = Math.ceil(squares / 25)
  return lines * CELL + (lines - 1) * CELL_GAP + CELL_GAP
}

describe('layoutBibleMap', () => {
  it('stacks each Testament as a title, then a card of books, a line of squares each', () => {
    const map = layout()
    const [old, testament] = map.sections
    expect(old.titleTop).toBe(0)
    expect(old.card.y).toBe(TITLE_HEIGHT + SECTION_GAP)
    const lines = [lineHeight(50), lineHeight(40), lineHeight(4)]
    expect(old.lines.map(line => line.hit.height)).toEqual(lines)
    expect(old.lines[1].hit.y).toBe(old.card.y + CARD_PADDING + lines[0])
    expect(old.card.height).toBe(2 * CARD_PADDING + lines.reduce((sum, h) => sum + h, 0))
    expect(testament.titleTop).toBe(old.card.y + old.card.height + SECTION_GAP)
    expect(map.height).toBe(testament.card.y + testament.card.height)
  })

  it('wraps a book’s squares beside its name, 25 to a line, each with its reading', () => {
    const genesis = layout().sections[0].lines[0]
    expect(genesis.squares).toHaveLength(50)
    const left = ROW_PADDING + LABEL_WIDTH + ROW_GAP
    expect(genesis.squares[0]).toEqual({ x: left, y: genesis.hit.y, read: false })
    expect(genesis.squares[2].read).toBe(true)
    expect(genesis.squares[25]).toEqual({
      x: left,
      y: genesis.hit.y + CELL + CELL_GAP,
      read: false,
    })
    expect(layout().squares).toHaveLength(50 + 40 + 4 + 28 + 1)
  })

  it('opens a book in place: rules around it, its name line, its chapters as tiles', () => {
    const closed = layout()
    const map = layout(2)
    const exodus = map.sections[0].lines[1]
    expect(exodus.open).toBe(true)
    expect(exodus.squares).toEqual([])
    const top = closed.sections[0].lines[1].hit.y
    expect(map.rules[0]).toEqual({
      x: ROW_PADDING,
      y: top + OPEN_SPACING,
      width: WIDTH - ROW_PADDING,
      height: HAIRLINE,
    })
    expect(exodus.hit).toEqual({
      x: 0,
      y: top + OPEN_SPACING + HAIRLINE,
      width: WIDTH,
      height: OPEN_HEADER,
    })
    expect(exodus.tiles).toHaveLength(40)
    expect(exodus.tiles[12]).toMatchObject({
      x: ROW_PADDING,
      y: exodus.hit.y + OPEN_HEADER + TILE + TILE_GAP,
      chapter: 13,
    })
    // Four lines of tiles, the space under them, the rule, the space after it.
    const opened =
      OPEN_SPACING +
      HAIRLINE +
      OPEN_HEADER +
      4 * TILE +
      3 * TILE_GAP +
      OPEN_BOTTOM +
      HAIRLINE +
      OPEN_SPACING
    expect(map.sections[0].lines[2].hit.y).toBeCloseTo(top + opened)
    expect(map.squares).toHaveLength(closed.squares.length - 40)
  })

  it('draws no rule above the first book, nor below the last', () => {
    expect(layout(1).rules).toHaveLength(1)
    expect(layout(1).sections[0].lines[0].hit.y).toBe(TITLE_HEIGHT + SECTION_GAP + CARD_PADDING)
    expect(layout(57).rules).toHaveLength(1)
  })
})

describe('hitBibleMap', () => {
  it('finds the book under the finger, anywhere on its line', () => {
    const map = layout()
    const exodus = map.sections[0].lines[1].hit
    expect(hitBibleMap(map, 5, exodus.y + 1)).toMatchObject({ kind: 'book', book: 2 })
    expect(hitBibleMap(map, WIDTH - 1, exodus.y + exodus.height - 0.5)).toMatchObject({
      kind: 'book',
      book: 2,
    })
  })

  it('finds a chapter of the opened book, the gaps between tiles included', () => {
    const map = layout(1)
    const tile = map.sections[0].lines[0].tiles[0]
    expect(hitBibleMap(map, tile.x + 1, tile.y + 1)).toMatchObject({ chapter: 1, book: 1 })
    // Just right of the first tile, in the gap: still chapter 1; past half the gap, chapter 2.
    expect(hitBibleMap(map, tile.x + TILE + 1, tile.y + 1)).toMatchObject({ chapter: 1 })
    expect(hitBibleMap(map, tile.x + TILE + 3, tile.y + 1)).toMatchObject({ chapter: 2 })
    // The opened book's name line closes it.
    const header = map.sections[0].lines[0].hit
    expect(hitBibleMap(map, 200, header.y + 2)).toMatchObject({ kind: 'book', book: 1 })
  })

  it('finds nothing on a title or between the cards', () => {
    const map = layout()
    expect(hitBibleMap(map, 100, 4)).toBeUndefined()
    expect(hitBibleMap(map, 100, map.sections[1].titleTop + 2)).toBeUndefined()
  })
})
