// Where everything of Ma Bible's grid sits, in points from the top of the grid: the two Testaments,
// each a title then a card of books, a closed book a line of small squares, the opened one its
// chapters as tiles. One layout for the picture the phone draws, for the views of the Web, for the
// finger and for the screen reader. Pure: no React, no Skia.

export const CELL = 11
export const CELL_GAP = 2
/** Space between an opened book's separators and the stuck books around it. */
export const OPEN_SPACING = 8
/** The column of the book's short name, wide enough for « 1Chr » or « Titus ». */
export const LABEL_WIDTH = 38
/** The name's line: one line of squares and the gap under it, so names of stuck books never touch. */
export const LABEL_LINE = CELL + CELL_GAP
/** A chapter of an opened book: the same square, drawn larger, with the same rounding. */
export const TILE = 26
export const TILE_GAP = 4
/** A book's line is inset by 14 in its card, then its name and a gap of 10 before the squares. */
export const ROW_PADDING = 14
export const ROW_GAP = 10
/** The opened book's line: its name and its count, 8 above and 6 below. */
export const OPEN_HEADER = 31
/** Under the opened book's chapters. */
export const OPEN_BOTTOM = 10
/** The card's padding above the first book and below the last. */
export const CARD_PADDING = 12
/** A Testament's title line, and the space between it, its card and the next title. */
export const TITLE_HEIGHT = 16
export const SECTION_GAP = 12

export type MapBook = {
  /** The book's number, 1 to 66. */
  id: number
  /** Whether each chapter is read, in order. */
  read: boolean[]
}

export type MapSection<Key extends string = string> = { key: Key; books: MapBook[] }

export type Box = { x: number; y: number; width: number; height: number }

export type Square = { x: number; y: number; read: boolean }

export type Tile = Box & { chapter: number; read: boolean }

export type BookLine = {
  book: MapBook
  /** Where a tap opens or closes the book: the closed line, or the opened book's name line. */
  hit: Box
  /** The top of the name: the first line of squares, or the opened book's name line. */
  labelTop: number
  open: boolean
  /** A closed book's squares. */
  squares: Square[]
  /** The opened book's chapters. */
  tiles: Tile[]
}

export type SectionLayout<Key extends string = string> = {
  key: Key
  titleTop: number
  card: Box
  lines: BookLine[]
}

export type BibleMapLayout<Key extends string = string> = {
  width: number
  height: number
  sections: SectionLayout<Key>[]
  /** The squares of every closed book, for a single picture. */
  squares: Square[]
  /** The thin rules above and below the opened book. */
  rules: Box[]
}

/** How many squares of CELL, CELL_GAP apart, fit in a line of the grid. */
const perLine = (width: number, size: number, gap: number) =>
  Math.max(1, Math.floor((width + gap) / (size + gap)))

/** The width the squares of a closed book have: the card less its insets, the name and its gap. */
export const gridWidthOf = (width: number) => width - 2 * ROW_PADDING - LABEL_WIDTH - ROW_GAP

/**
 * Lays Ma Bible out for a width (the cards' width) and the book opened, if any. A rule is a
 * hairline: its thickness is the screen's.
 */
export const layoutBibleMap = <Key extends string>({
  sections,
  width,
  openBook,
  hairline,
}: {
  sections: MapSection<Key>[]
  width: number
  openBook?: number
  hairline: number
}): BibleMapLayout<Key> => {
  const gridLeft = ROW_PADDING + LABEL_WIDTH + ROW_GAP
  const cellsPerLine = perLine(gridWidthOf(width), CELL, CELL_GAP)
  const tilesPerLine = perLine(width - 2 * ROW_PADDING, TILE, TILE_GAP)
  const squares: Square[] = []
  const rules: Box[] = []
  const laid: SectionLayout<Key>[] = []
  let y = 0

  sections.forEach((section, sectionIndex) => {
    if (sectionIndex > 0) y += SECTION_GAP
    const titleTop = y
    y += TITLE_HEIGHT + SECTION_GAP
    const cardTop = y
    y += CARD_PADDING
    const lines: BookLine[] = section.books.map((book, index) => {
      const first = index === 0
      const last = index === section.books.length - 1
      if (book.id !== openBook) {
        const rows = Math.ceil(book.read.length / cellsPerLine)
        const height = rows * CELL + (rows - 1) * CELL_GAP + CELL_GAP
        const lineSquares = book.read.map((read, chapter) => ({
          x: gridLeft + (chapter % cellsPerLine) * (CELL + CELL_GAP),
          y: y + Math.floor(chapter / cellsPerLine) * (CELL + CELL_GAP),
          read,
        }))
        squares.push(...lineSquares)
        const line: BookLine = {
          book,
          hit: { x: 0, y, width, height },
          labelTop: y,
          open: false,
          squares: lineSquares,
          tiles: [],
        }
        y += height
        return line
      }
      if (!first) {
        y += OPEN_SPACING
        rules.push({ x: ROW_PADDING, y, width: width - ROW_PADDING, height: hairline })
        y += hairline
      }
      const header = { x: 0, y, width, height: OPEN_HEADER }
      y += OPEN_HEADER
      const tiles = book.read.map((read, chapter) => ({
        x: ROW_PADDING + (chapter % tilesPerLine) * (TILE + TILE_GAP),
        y: y + Math.floor(chapter / tilesPerLine) * (TILE + TILE_GAP),
        width: TILE,
        height: TILE,
        chapter: chapter + 1,
        read,
      }))
      const rows = Math.ceil(book.read.length / tilesPerLine)
      y += rows * TILE + (rows - 1) * TILE_GAP + OPEN_BOTTOM
      if (!last) {
        rules.push({ x: ROW_PADDING, y, width: width - ROW_PADDING, height: hairline })
        y += hairline + OPEN_SPACING
      }
      return { book, hit: header, labelTop: header.y, open: true, squares: [], tiles }
    })
    y += CARD_PADDING
    laid.push({
      key: section.key,
      titleTop,
      card: { x: 0, y: cardTop, width, height: y - cardTop },
      lines,
    })
  })

  return { width, height: y, sections: laid, squares, rules }
}

export type MapHit =
  | { kind: 'book'; book: number; box: Box }
  | { kind: 'chapter'; book: number; chapter: number; box: Box }

const inside = (box: Box, x: number, y: number, slop = 0) =>
  x >= box.x - slop &&
  x < box.x + box.width + slop &&
  y >= box.y - slop &&
  y < box.y + box.height + slop

/**
 * What a finger at (x, y) touches: a chapter of the opened book (every point of its grid lands on
 * one, half the gap around each tile), else a book's line, else nothing (a title, a gap).
 */
export const hitBibleMap = (layout: BibleMapLayout, x: number, y: number): MapHit | undefined => {
  for (const section of layout.sections) {
    if (!inside(section.card, x, y)) continue
    for (const line of section.lines) {
      for (const tile of line.tiles) {
        if (inside(tile, x, y, TILE_GAP / 2)) {
          return { kind: 'chapter', book: line.book.id, chapter: tile.chapter, box: tile }
        }
      }
      if (inside(line.hit, x, y)) return { kind: 'book', book: line.book.id, box: line.hit }
    }
  }
  return undefined
}
