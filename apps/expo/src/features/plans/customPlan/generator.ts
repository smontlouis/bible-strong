/**
 * The generator of the plans a reader builds: a recipe gives a list of days, each a list of
 * passages. Pure and deterministic: no date, no network, no state. The same recipe always gives
 * the same plan, which is how a plan is rebuilt on another device from its recipe alone.
 */
import type { CustomPlanRecipe } from '~common/types'
import { chronologicalOrder, PSALMS_OF_DAVID } from './chronology'
import { decodePassages, rangeRuns } from './passages'

const PSALMS = 19
const PROVERBS = 20
/** The longest plan: about thirteen years of daily reading. */
export const MAX_PLAN_DAYS = 5000

export type GeneratorRecipe = Omit<CustomPlanRecipe, 'title' | 'lang' | 'speed'>
export type CustomPlanOrder = CustomPlanRecipe['order']
export type CustomPlanSplit = CustomPlanRecipe['split']

/** Verse words, by book, chapter (index 0 is chapter 1) and verse (index 0 is verse 1). */
export type WordTable = Readonly<Record<number, readonly (readonly number[])[]>>
/** Where sections start, by book: `"chapter.verse"`. */
export type SectionTable = Readonly<Record<number, ReadonlySet<string>>>

export interface GeneratorData {
  words: WordTable
  sections: SectionTable
}

/** Verses `from` to `to` of one chapter. */
export interface Passage {
  book: number
  chapter: number
  from: number
  to: number
  words: number
}

export interface GeneratedDay {
  passages: Passage[]
  /** The psalm and the proverb of the day, read after the passages. */
  extras: Passage[]
  words: number
}

export interface GeneratedPlan {
  days: GeneratedDay[]
  /** Fewer days than asked: the chapters ran out before the days (Jude alone is one day). */
  capped: boolean
}

interface Run {
  book: number
  chapter: number
  from: number
  to: number
}

/** A verse and where a reading may stop before it: 3 a section starts, 2 a chapter, 1 a verse. */
interface Unit {
  book: number
  chapter: number
  verse: number
  words: number
  level: number
}

const chapterVerses = (words: WordTable, book: number, chapter: number) =>
  words[book]?.[chapter - 1] ?? []

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0)

const isNewTestament = (book: number) => book >= 40 && book <= 66

/** The reading as runs of verses, in reading order, for the recipe's books. */
export const readingRuns = (
  books: readonly number[],
  order: CustomPlanOrder,
  words: WordTable,
  /** The recipe's generator version, which decides the chronological order. */
  generator: number
): Run[] => {
  const whole = (book: number): Run[] =>
    (words[book] ?? []).map((verses, index) => ({
      book,
      chapter: index + 1,
      from: 1,
      to: verses.length,
    }))
  if (order === 'canonical') return books.flatMap(whole)
  const chosen = new Set(books)
  const placed = new Set<string>()
  const runs: Run[] = []
  const push = (book: number, first: number, last: number) => {
    if (!chosen.has(book) || !words[book]) return
    for (let chapter = first; chapter <= Math.min(last, words[book].length); chapter += 1) {
      const key = `${book}.${chapter}`
      if (placed.has(key)) continue
      placed.add(key)
      runs.push({ book, chapter, from: 1, to: chapterVerses(words, book, chapter).length })
    }
  }
  const chronology = chronologicalOrder(generator)
  const placedPsalms = new Set(
    chronology.flatMap(entry => (Array.isArray(entry) && entry[0] === PSALMS ? [entry[1]] : []))
  )
  for (const entry of chronology) {
    if (entry === PSALMS_OF_DAVID) {
      const count = words[PSALMS]?.length ?? 0
      for (let chapter = 1; chapter <= count; chapter += 1)
        if (!placedPsalms.has(chapter)) push(PSALMS, chapter, chapter)
    } else if (typeof entry === 'number') push(entry, 1, Infinity)
    else push(entry[0], entry[1], entry[2])
  }
  // A chosen book the chronology does not place is read at the end.
  for (const book of books) push(book, 1, Infinity)
  return runs
}

const verseUnits = (runs: Run[], data: GeneratorData, withSections: boolean): Unit[] => {
  const units: Unit[] = []
  for (const run of runs) {
    const verses = chapterVerses(data.words, run.book, run.chapter)
    const heads = withSections ? data.sections[run.book] : undefined
    for (let verse = run.from; verse <= run.to; verse += 1) {
      // A passage the reader starts inside a chapter stops a reading as a chapter does.
      let level = verse === run.from ? 2 : 1
      if (heads?.has(`${run.chapter}.${verse}`)) level = 3
      units.push({
        book: run.book,
        chapter: run.chapter,
        verse,
        words: verses[verse - 1] ?? 0,
        level,
      })
    }
  }
  return units
}

/**
 * Cuts `units` into `days` contiguous parts of nearly equal weight, only where `allowed(i)` (a
 * cut before unit i). Each day aims at an equal share of the weight left, so that one heavy day
 * does not push the next ones.
 */
export const partition = <T>(
  units: readonly T[],
  requestedDays: number,
  weight: (unit: T) => number,
  allowed: (index: number) => boolean
): T[][] => {
  const places = [0]
  for (let index = 1; index < units.length; index += 1) if (allowed(index)) places.push(index)
  const days = Math.min(requestedDays, places.length)
  const prefix = [0]
  units.forEach((unit, index) => (prefix[index + 1] = prefix[index] + weight(unit)))
  const total = prefix[units.length]
  const cuts = [0]
  let place = 1
  for (let day = 1; day < days; day += 1) {
    const start = prefix[cuts[day - 1]]
    const target = start + (total - start) / (days - day + 1)
    const last = places.length - (days - day)
    while (place < last && prefix[places[place + 1]] <= target) place += 1
    let best = place
    if (
      place + 1 <= last &&
      Math.abs(prefix[places[place + 1]] - target) < Math.abs(prefix[places[place]] - target)
    )
      best = place + 1
    cuts.push(places[best])
    place = best + 1
  }
  cuts.push(units.length)
  const parts: T[][] = []
  for (let day = 0; day + 1 < cuts.length; day += 1)
    parts.push(units.slice(cuts[day], cuts[day + 1]))
  return parts
}

/**
 * Where a split may cut. Chapters: chapter starts only. Length: chapter starts, and verses inside
 * a chapter heavier than a day and a half. Sections: section starts, chapter starts inside a
 * section heavier than a day and a half, then verses inside such a chapter.
 */
const cutRule = (units: Unit[], split: CustomPlanSplit, target: number) => {
  if (split === 'chapters') return (index: number) => units[index].level >= 2
  const spanWeight = (index: number, level: number) => {
    let start = index
    while (start > 0 && units[start].level < level) start -= 1
    let end = index + 1
    while (end < units.length && units[end].level < level) end += 1
    let total = 0
    for (let unit = start; unit < end; unit += 1) total += units[unit].words
    return total
  }
  const heavy = (index: number, level: number) => spanWeight(index, level) > target * 1.5
  if (split === 'length') return (index: number) => units[index].level >= 2 || heavy(index, 2)
  return (index: number) => {
    const level = units[index].level
    if (level >= 3) return true
    if (level === 2) return heavy(index, 3)
    return heavy(index, 3) && heavy(index, 2)
  }
}

const splitTrack = (units: Unit[], days: number, split: CustomPlanSplit): Unit[][] => {
  if (!units.length || days < 1) return []
  if (split === 'chapters')
    return partition(
      units,
      days,
      unit => (unit.verse === 1 ? 1 : 0),
      index => units[index].level >= 2
    )
  const rule = cutRule(units, split, sum(units.map(unit => unit.words)) / days)
  const known = new Map<number, boolean>()
  const allowed = (index: number) => {
    if (!known.has(index)) known.set(index, rule(index))
    return known.get(index)!
  }
  return partition(units, days, unit => unit.words, allowed)
}

/** Consecutive verses as passages that each stay inside one chapter. */
const toPassages = (units: Unit[]): Passage[] => {
  const passages: Passage[] = []
  for (const unit of units) {
    const last = passages[passages.length - 1]
    if (
      last &&
      last.book === unit.book &&
      last.chapter === unit.chapter &&
      last.to === unit.verse - 1
    ) {
      last.to = unit.verse
      last.words += unit.words
    } else
      passages.push({
        book: unit.book,
        chapter: unit.chapter,
        from: unit.verse,
        to: unit.verse,
        words: unit.words,
      })
  }
  return passages
}

const wholeChapter = (book: number, chapter: number, verses: readonly number[]): Passage => ({
  book,
  chapter,
  from: 1,
  to: verses.length,
  words: sum(verses),
})

/** The daily psalms: the 150, Psalm 119 in eight portions of 22 verses. */
const psalmCycle = (words: WordTable): Passage[] =>
  (words[PSALMS] ?? []).flatMap((verses, index) => {
    const chapter = index + 1
    if (chapter !== 119 || verses.length < 160) return [wholeChapter(PSALMS, chapter, verses)]
    const portions: Passage[] = []
    for (let from = 1; from <= verses.length; from += 22) {
      const to = Math.min(verses.length, from + 21)
      portions.push({ book: PSALMS, chapter, from, to, words: sum(verses.slice(from - 1, to)) })
    }
    return portions
  })

const proverbCycle = (words: WordTable): Passage[] =>
  (words[PROVERBS] ?? []).map((verses, index) => wholeChapter(PROVERBS, index + 1, verses))

/** The days of the main reading, by track (the two Testaments side by side are two). */
const mainTracks = (recipe: GeneratorRecipe, data: GeneratorData, days: number): Unit[][][] => {
  const withSections = recipe.split === 'sections'
  if (recipe.passages !== undefined) {
    const own = decodePassages(data.words, recipe.passages).map(day =>
      verseUnits(
        day.flatMap(range => rangeRuns(data.words, range)),
        data,
        withSections
      )
    )
    return [
      recipe.ownDays ? own.slice(0, MAX_PLAN_DAYS) : splitTrack(own.flat(), days, recipe.split),
    ]
  }
  const books = recipe.books.filter(
    book =>
      Boolean(data.words[book]) &&
      !(recipe.dailyPsalm && book === PSALMS) &&
      !(recipe.dailyProverb && book === PROVERBS)
  )
  const tracks = recipe.parallel
    ? [books.filter(book => !isNewTestament(book)), books.filter(isNewTestament)]
    : [books]
  return tracks
    .map(track =>
      verseUnits(readingRuns(track, recipe.order, data.words, recipe.generator), data, withSections)
    )
    .filter(units => units.length)
    .map(units => splitTrack(units, days, recipe.split))
}

export const generatePlan = (recipe: GeneratorRecipe, data: GeneratorData): GeneratedPlan => {
  const days = Math.min(MAX_PLAN_DAYS, Math.max(1, Math.floor(recipe.days) || 1))
  const split = mainTracks(recipe, data, days)
  const count = Math.max(0, ...split.map(parts => parts.length))
  const psalms = recipe.dailyPsalm ? psalmCycle(data.words) : []
  const proverbs = recipe.dailyProverb ? proverbCycle(data.words) : []
  // Psalms or Proverbs alone, read daily: the cycle is the plan.
  const extrasOnly = !count && (psalms.length || proverbs.length)
  const total = extrasOnly ? days : count
  const result: GeneratedDay[] = []
  for (let day = 0; day < total; day += 1) {
    const passages = split.flatMap(parts => (parts[day] ? toPassages(parts[day]) : []))
    const extras: Passage[] = []
    if (psalms.length) extras.push(psalms[day % psalms.length])
    if (proverbs.length) extras.push(proverbs[day % proverbs.length])
    result.push({ passages, extras, words: sum([...passages, ...extras].map(p => p.words)) })
  }
  return { days: result, capped: total < days }
}

/** The most reading days the recipe can be cut into. */
export const maxPlanDays = (recipe: GeneratorRecipe, data: GeneratorData): number =>
  generatePlan({ ...recipe, days: MAX_PLAN_DAYS }, data).days.length

/** Words of the heaviest day. */
export const heaviestDay = (plan: GeneratedPlan): number =>
  Math.max(0, ...plan.days.map(day => day.words))

/**
 * The fewest reading days that keep every day under `maxWords`, or undefined when even the
 * finest cut cannot (a single verse heavier than the limit).
 */
export const minDaysUnder = (
  recipe: GeneratorRecipe,
  data: GeneratorData,
  maxWords: number
): number | undefined => {
  let high = maxPlanDays(recipe, data)
  if (heaviestDay(generatePlan({ ...recipe, days: high }, data)) > maxWords) return undefined
  let low = 1
  while (low < high) {
    const middle = Math.floor((low + high) / 2)
    if (heaviestDay(generatePlan({ ...recipe, days: middle }, data)) <= maxWords) high = middle
    else low = middle + 1
  }
  return low
}
