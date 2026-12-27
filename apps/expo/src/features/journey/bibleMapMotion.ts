// How Ma Bible moves when a book opens or closes: every chapter goes from its small square to its
// tile, the books under it are pushed, and the short name becomes the full one. Pure: the plan is
// made from two layouts, the drawing (BibleMapGrid) only follows it.

import { type BibleMapLayout, type BookLine, type Box, type ChapterReading } from './bibleMapLayout'

export const lerp = (from: number, to: number, progress: number) => {
  'worklet'
  return from + (to - from) * progress
}

export const clamp01 = (value: number) => {
  'worklet'
  return Math.min(1, Math.max(0, value))
}

/** The share of the movement by which the last chapter starts after the first: a short wave. */
export const WAVE = 0.35

/**
 * How far chapter `index` of `count` has gone, when the book has gone `openness` of the way (0
 * closed, 1 open). The first chapters lead, the last follow; all are home together. A function of
 * the openness alone, so closing plays the opening backwards and a reversal never jumps.
 */
export const waveProgress = (openness: number, index: number, count: number) => {
  'worklet'
  if (count <= 1) return clamp01(openness)
  const delay = (WAVE * index) / (count - 1)
  return clamp01((openness - delay) / (1 - WAVE))
}

/** Letters compared without case or accents: « É » is an « e ». */
const plain = (char: string) => char.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/**
 * Where each letter of the short name is found in the full name, in order (« Gn » in « Genèse »:
 * 0 and 2), or -1 where it is not. Spaces are never matched: they only part words.
 */
export const matchLetters = (short: string, full: string) => {
  const fullChars = Array.from(full).map(plain)
  let next = 0
  return Array.from(short).map(char => {
    const letter = plain(char)
    if (letter.trim() === '') return -1
    const found = fullChars.indexOf(letter, next)
    if (found < 0) return -1
    next = found + 1
    return found
  })
}

/** A letter of a word set in a font: the letter and where it starts, from the word's start. */
export type Letter = { char: string; x: number }

export const lettersOf = (text: string, widthOf: (char: string) => number): Letter[] => {
  let x = 0
  return Array.from(text).map(char => {
    const letter = { char, x }
    x += widthOf(char)
    return letter
  })
}

/** The short name becoming the full one: letters that glide, letters that come, letters that go. */
export type NameMorph = {
  /** A letter of both: drawn as the short one at first, as the full one at the end. */
  moving: { from: string; to: string; fromX: number; toX: number }[]
  /** A letter only the full name has; `order` its rank among them, for a short wave. */
  entering: { char: string; x: number; order: number }[]
  /** A letter only the short name has. */
  leaving: { char: string; x: number }[]
}

export const morphName = (short: Letter[], full: Letter[]): NameMorph => {
  const matches = matchLetters(
    short.map(letter => letter.char).join(''),
    full.map(letter => letter.char).join('')
  )
  const matched = new Set(matches.filter(index => index >= 0))
  const entering = full
    .filter((letter, index) => !matched.has(index) && letter.char.trim() !== '')
    .map((letter, order) => ({ char: letter.char, x: letter.x, order }))
  return {
    moving: short.flatMap((letter, index) =>
      matches[index] >= 0
        ? [
            {
              from: letter.char,
              to: full[matches[index]].char,
              fromX: letter.x,
              toX: full[matches[index]].x,
            },
          ]
        : []
    ),
    entering,
    leaving: short
      .filter((letter, index) => matches[index] < 0 && letter.char.trim() !== '')
      .map(letter => ({ char: letter.char, x: letter.x })),
  }
}

/** A chapter on its way: its small square in the closed layout, its tile in the opened one. */
export type CellMotion = ChapterReading & {
  closed: Box
  open: Box
  chapter: number
  ringed?: boolean
}

/** A book opening or closing between two layouts. */
export type BookMotion = {
  book: number
  /** Whether it opens going from the first layout to the second (else it closes). */
  opening: boolean
  closed: BookLine
  open: BookLine
  cells: CellMotion[]
  /** The opened book's rules, and where each lies once the book is closed: its line's edge. */
  rules: { open: Box; closedY: number }[]
}

const lineOf = (layout: BibleMapLayout, book: number) => {
  for (const section of layout.sections) {
    for (const line of section.lines) if (line.book.id === book) return line
  }
  throw new Error(`No book ${book} in the layout`)
}

const bookMotion = (
  from: BibleMapLayout,
  to: BibleMapLayout,
  book: number,
  opening: boolean
): BookMotion => {
  const closed = lineOf(opening ? from : to, book)
  const open = lineOf(opening ? to : from, book)
  return {
    book,
    opening,
    closed,
    open,
    cells: open.tiles.map((tile, index) => ({
      closed: {
        x: closed.squares[index].x,
        y: closed.squares[index].y,
        width: closed.squares[index].size,
        height: closed.squares[index].size,
      },
      open: { x: tile.x, y: tile.y, width: tile.width, height: tile.height },
      read: tile.read,
      ...(tile.elsewhere && { elsewhere: true }),
      ...(tile.ringed && { ringed: true }),
      chapter: tile.chapter,
    })),
    rules: open.rules.map(rule => ({
      open: rule,
      closedY: rule.y < open.hit.y ? closed.hit.y : closed.hit.y + closed.hit.height,
    })),
  }
}

/** The books that stay closed, by how far they move: drawn as one picture each, pushed. */
export type StaticGroup = {
  /** Where they were, less where they go: the push, all of it at the start. */
  shift: number
  /** Their lines, as the second layout puts them. */
  lines: BookLine[]
}

export type MapMotion = {
  from: BibleMapLayout
  to: BibleMapLayout
  books: BookMotion[]
  groups: StaticGroup[]
}

/** Everything that moves between two layouts of the same books, the opened book only differing. */
export const planMotion = (from: BibleMapLayout, to: BibleMapLayout): MapMotion => {
  const books = [
    ...(from.openBook !== undefined ? [bookMotion(from, to, from.openBook, false)] : []),
    ...(to.openBook !== undefined ? [bookMotion(from, to, to.openBook, true)] : []),
  ]
  const groups: StaticGroup[] = []
  to.sections.forEach((section, sectionIndex) => {
    section.lines.forEach((line, row) => {
      if (line.book.id === from.openBook || line.book.id === to.openBook) return
      const shift = from.sections[sectionIndex].lines[row].hit.y - line.hit.y
      const group = groups.find(candidate => candidate.shift === shift)
      if (group) group.lines.push(line)
      else groups.push({ shift, lines: [line] })
    })
  })
  return { from, to, books, groups }
}
