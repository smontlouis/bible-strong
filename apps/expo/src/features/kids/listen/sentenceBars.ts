import type { PagePart } from '../kidsCatalog'

/** A stroke of light behind a line of the sentence, from the top left corner of the words. */
export type Bar = { left: number; top: number; width: number; height: number }

/** What a line of the page holds: its characters, and where it lies. */
export type Line = { from: number; to: number; x: number; y: number; height: number }

/** The characters of each line, whether or not the device gives the spaces it broke them at. */
export const placedLines = (
  text: string,
  lines: { text: string; x: number; y: number; height: number }[]
): Line[] => {
  let cursor = 0
  return lines.flatMap(({ text: words, x, y, height }) => {
    const shown = words.trim()
    const from = text.indexOf(shown, cursor)
    if (!shown || from < 0) return []
    cursor = from + shown.length
    return [{ from, to: cursor, x, y, height }]
  })
}

/** The stretches of text whose widths place a sentence: its lines are cut where it is. */
export const stretches = (lines: Line[], [from, to]: [from: number, to: number]) =>
  lines.flatMap(line => {
    const start = Math.max(from, line.from)
    const end = Math.min(to, line.to)
    return start < end ? [{ line, start, end }] : []
  })

/** The parts of a page between two of its characters. */
export const cutParts = (parts: PagePart[], from: number, to: number) => {
  let start = 0
  return parts.flatMap(part => {
    const first = start
    start += part.text.length
    const text = part.text.slice(Math.max(0, from - first), Math.max(0, to - first))
    return text ? [{ ...part, text }] : []
  })
}
