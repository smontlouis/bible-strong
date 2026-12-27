/**
 * The list a reader composes passage by passage, and the changes it takes. Pure: each change gives
 * a new composition, so that the screen can go back to the one before.
 */
import type { WordTable } from './generator'
import { encodePassages, rangeRuns, type PassageRange } from './passages'

/** A line of the list. Its id stays through every change; the same passage may stand twice. */
export interface PlanLine extends PassageRange {
  id: number
  /** The group it is listed under, an index of `groups`. */
  group?: number
}

/** One line a day; the whole list over a number of days; or days the reader cuts. */
export type PassageSpread = 'each' | 'days' | 'own'

export interface Composition {
  lines: PlanLine[]
  /** The headings of the list when it started from a ready-made order, as translation keys. */
  groups: string[]
  spread: PassageSpread
  /** The lines that start a day in the reader's own days, by id; the first line always does. */
  dayStarts: number[]
}

export const EMPTY_COMPOSITION: Composition = {
  lines: [],
  groups: [],
  spread: 'each',
  dayStarts: [],
}

const nextId = (lines: readonly PlanLine[]) =>
  lines.reduce((highest, line) => Math.max(highest, line.id), 0) + 1

/** The passages at the end of the list, each on its own line and, once days are cut, its own day. */
export const addPassages = (
  composition: Composition,
  ranges: readonly PassageRange[]
): Composition => {
  const first = nextId(composition.lines)
  const group = composition.groups.length ? composition.groups.length - 1 : undefined
  const added = ranges.map((range, index) => ({
    ...range,
    id: first + index,
    ...(group === undefined ? {} : { group }),
  }))
  return {
    ...composition,
    lines: [...composition.lines, ...added],
    dayStarts:
      composition.spread === 'own' || composition.dayStarts.length
        ? [...composition.dayStarts, ...added.map(line => line.id)]
        : composition.dayStarts,
  }
}

/** Without the line; the day it opened now opens on the line after it. */
export const removeLine = (composition: Composition, id: number): Composition => {
  const index = composition.lines.findIndex(line => line.id === id)
  if (index < 0) return composition
  const after = composition.lines[index + 1]
  const opened = composition.dayStarts.includes(id)
  const dayStarts = composition.dayStarts.filter(start => start !== id)
  return {
    ...composition,
    lines: composition.lines.filter(line => line.id !== id),
    dayStarts:
      opened && after && !dayStarts.includes(after.id) ? [...dayStarts, after.id] : dayStarts,
  }
}

export const replaceLine = (
  composition: Composition,
  id: number,
  range: PassageRange
): Composition => ({
  ...composition,
  lines: composition.lines.map(line =>
    line.id === id
      ? { ...range, id, ...(line.group === undefined ? {} : { group: line.group }) }
      : line
  ),
})

/** The line cut into its chapters; the first keeps its place and its day. */
export const splitLine = (words: WordTable, composition: Composition, id: number): Composition => {
  const first = nextId(composition.lines)
  return {
    ...composition,
    lines: composition.lines.flatMap(line =>
      line.id === id
        ? rangeRuns(words, line).map(({ book, chapter, from, to }, index) => ({
            book,
            startChapter: chapter,
            startVerse: from,
            endChapter: chapter,
            endVerse: to,
            id: index ? first + index - 1 : id,
            ...(line.group === undefined ? {} : { group: line.group }),
          }))
        : [line]
    ),
  }
}

/** Whether the line at this place opens a day the reader cut; the first one always does. */
const opensDay = ({ lines, dayStarts }: Composition, index: number) =>
  index === 0 || index >= lines.length || dayStarts.includes(lines[index].id)

/**
 * The line before another (`before`), or last of its new group. Alone on its day, it keeps a day
 * of its own, unless it lands between two lines of the same day.
 */
export const moveLine = (
  composition: Composition,
  id: number,
  { before, group }: { before?: number; group?: number }
): Composition => {
  const from = composition.lines.findIndex(item => item.id === id)
  const line = composition.lines[from]
  if (!line || before === id) return composition
  const rest = removeLine(composition, id)
  let index = rest.lines.findIndex(item => item.id === before)
  if (index < 0)
    // Past the last line of the group, or of the groups before it when it is empty.
    index =
      group === undefined
        ? rest.lines.length
        : rest.lines.reduce(
            (end, item, position) => ((item.group ?? 0) <= group ? position + 1 : end),
            0
          )
  const { group: _group, ...range } = line
  const moved: PlanLine = group === undefined ? range : { ...range, group }
  const lines = [...rest.lines.slice(0, index), moved, ...rest.lines.slice(index)]
  const ownDay =
    composition.dayStarts.length > 0 &&
    opensDay(composition, from) &&
    opensDay(composition, from + 1) &&
    opensDay(rest, index)
  if (!ownDay) return { ...rest, lines }
  // The line after it opens the next day, even when it was the first and never said so.
  const opening = lines.slice(index, index + 2).map(item => item.id)
  return { ...rest, lines, dayStarts: [...new Set([...rest.dayStarts, ...opening])] }
}

/** The line at another place among those of its group. */
export const reorderLine = (composition: Composition, id: number, toIndex: number): Composition => {
  const line = composition.lines.find(item => item.id === id)
  if (!line) return composition
  const others = composition.lines.filter(item => item.id !== id && item.group === line.group)
  return moveLine(composition, id, { before: others[toIndex]?.id, group: line.group })
}

/** The way of sharing the list out; the reader's own days start as one line a day. */
export const withSpread = (composition: Composition, spread: PassageSpread): Composition => ({
  ...composition,
  spread,
  dayStarts:
    spread === 'own' && !composition.dayStarts.length
      ? composition.lines.map(line => line.id)
      : composition.dayStarts,
})

/** A new day from this line on, or the line joined to the day before. */
export const toggleDayStart = (composition: Composition, id: number): Composition => ({
  ...composition,
  dayStarts: composition.dayStarts.includes(id)
    ? composition.dayStarts.filter(start => start !== id)
    : [...composition.dayStarts, id],
})

/** The lines of each day the reader decides: one a day, or cut by hand. */
export const ownDaysOf = ({ lines, spread, dayStarts }: Composition): PlanLine[][] => {
  if (spread === 'each') return lines.map(line => [line])
  const starts = new Set(dayStarts)
  return lines.reduce<PlanLine[][]>((days, line, index) => {
    if (!index || starts.has(line.id)) days.push([line])
    else days[days.length - 1].push(line)
    return days
  }, [])
}

/** The books read, each once, as they come. */
export const composedBooks = (lines: readonly PlanLine[]) => [
  ...new Set(lines.map(line => line.book)),
]

/** The passages whose book another Bible holds too. */
export const compositionInBooks = (
  composition: Composition,
  books: readonly number[]
): Composition =>
  composition.lines
    .filter(line => !books.includes(line.book))
    .reduce((kept, line) => removeLine(kept, line.id), composition)

/** What the recipe keeps of the list. */
export const composedRecipe = (words: WordTable, composition: Composition, days: number) => {
  if (composition.spread === 'days')
    return { passages: encodePassages(words, [composition.lines]), days }
  const own = ownDaysOf(composition)
  return { passages: encodePassages(words, own), ownDays: true, days: own.length }
}

/** The list a recipe keeps. */
export const recipeComposition = (
  days: readonly (readonly PassageRange[])[],
  ownDays: boolean
): Composition => {
  let id = 0
  const lines = days.map(day => day.map(range => ({ ...range, id: (id += 1) })))
  return {
    lines: lines.flat(),
    groups: [],
    spread: !ownDays ? 'days' : lines.every(day => day.length === 1) ? 'each' : 'own',
    dayStarts: ownDays ? lines.map(day => day[0].id) : [],
  }
}
