import type { CustomPlanRecipe } from '~common/types'
import {
  buildCustomPlan,
  CUSTOM_PLAN_GENERATOR,
  getGeneratorData,
  maxDayWords,
  minutesOf,
  passagesToSlices,
} from '../customPlan/customPlan'
import { isCustomPlanId, newCustomPlanId } from '../customPlan/customPlanId'
import {
  generatePlan,
  heaviestDay,
  maxPlanDays,
  minDaysUnder,
  readingRuns,
  type GeneratorRecipe,
} from '../customPlan/generator'
import { getPlanDayDate, getScheduledPlanDay, isPlanReadingDay } from '../readingCalendar'

const PROTESTANT = Array.from({ length: 66 }, (_, index) => index + 1)
const CATHOLIC = [
  ...Array.from({ length: 16 }, (_, index) => index + 1),
  67,
  68,
  17,
  72,
  73,
  18,
  19,
  20,
  21,
  22,
  69,
  70,
  23,
  24,
  25,
  71,
  ...Array.from({ length: 41 }, (_, index) => index + 26),
]

const data = getGeneratorData()
const recipe = (overrides: Partial<GeneratorRecipe> = {}): GeneratorRecipe => ({
  books: PROTESTANT,
  order: 'canonical',
  split: 'length',
  days: 365,
  ...overrides,
})

/** Every verse of the chosen books, read once, whatever the cut. */
const versesRead = (plan: ReturnType<typeof generatePlan>) => {
  const seen = new Map<string, number>()
  for (const day of plan.days)
    for (const passage of [...day.passages, ...day.extras])
      for (let verse = passage.from; verse <= passage.to; verse += 1) {
        const key = `${passage.book}.${passage.chapter}.${verse}`
        seen.set(key, (seen.get(key) ?? 0) + 1)
      }
  return seen
}
const versesOf = (books: number[]) =>
  books.reduce(
    (total, book) => total + data.words[book].reduce((sum, chapter) => sum + chapter.length, 0),
    0
  )

describe('custom plan generator', () => {
  it('holds every book of the Protestant and Catholic canons', () => {
    expect(CATHOLIC.every(book => data.words[book]?.length)).toBe(true)
    expect(data.words[19]).toHaveLength(150)
    expect(data.words[19][118]).toHaveLength(176)
  })

  it('places each chapter once in the chronological order', () => {
    for (const books of [PROTESTANT, CATHOLIC]) {
      const runs = readingRuns(books, 'chronological', data.words)
      const keys = runs.map(run => `${run.book}.${run.chapter}`)
      expect(new Set(keys).size).toBe(keys.length)
      expect(keys.length).toBe(books.reduce((total, book) => total + data.words[book].length, 0))
    }
    const runs = readingRuns(PROTESTANT, 'chronological', data.words)
    expect(runs[0]).toMatchObject({ book: 1, chapter: 1 })
    // Job comes after Genesis 11.
    expect(runs[11]).toMatchObject({ book: 18, chapter: 1 })
  })

  it.each([
    ['canonical', 'length'],
    ['canonical', 'chapters'],
    ['canonical', 'sections'],
    ['chronological', 'length'],
    ['chronological', 'sections'],
  ] as const)('reads every verse once (%s, %s)', (order, split) => {
    for (const days of [1, 7, 365, 1200]) {
      const plan = generatePlan(recipe({ order, split, days }), data)
      const seen = versesRead(plan)
      expect(seen.size).toBe(versesOf(PROTESTANT))
      expect([...seen.values()].every(count => count === 1)).toBe(true)
      // Cut by chapter, the 1 189 chapters are the most days.
      expect(plan.days).toHaveLength(split === 'chapters' ? Math.min(days, 1189) : days)
    }
  })

  it('keeps the days even', () => {
    const plan = generatePlan(recipe(), data)
    const words = plan.days.map(day => day.words)
    const average = words.reduce((sum, value) => sum + value, 0) / words.length
    expect(Math.max(...words)).toBeLessThan(average * 1.5)
    expect(Math.min(...words)).toBeGreaterThan(average * 0.4)
  })

  it('stops at the number of chapters when cutting by chapter', () => {
    const plan = generatePlan(recipe({ books: [65], split: 'chapters', days: 30 }), data)
    expect(plan.days).toHaveLength(1)
    expect(plan.capped).toBe(true)
    expect(maxPlanDays(recipe({ books: [65], split: 'length' }), data)).toBeGreaterThan(1)
  })

  it('adds a psalm and a proverb each day, out of the main reading', () => {
    const plan = generatePlan(recipe({ dailyPsalm: true, dailyProverb: true, days: 400 }), data)
    expect(plan.days[0].extras.map(extra => [extra.book, extra.chapter])).toEqual([
      [19, 1],
      [20, 1],
    ])
    expect(plan.days.every(day => day.passages.every(p => p.book !== 19 && p.book !== 20))).toBe(
      true
    )
    const portions = plan.days.flatMap(day => day.extras).filter(extra => extra.chapter === 119)
    expect(portions.slice(0, 8).map(portion => [portion.from, portion.to])).toEqual([
      [1, 22],
      [23, 44],
      [45, 66],
      [67, 88],
      [89, 110],
      [111, 132],
      [133, 154],
      [155, 176],
    ])
    expect(plan.days[31].extras[1]).toMatchObject({ book: 20, chapter: 1 })
  })

  it('reads the Psalms alone as a daily cycle', () => {
    const plan = generatePlan(recipe({ books: [19], dailyPsalm: true, days: 30 }), data)
    expect(plan.days).toHaveLength(30)
    expect(plan.days[29].extras[0]).toMatchObject({ book: 19, chapter: 30 })
  })

  it('reads both Testaments each day side by side', () => {
    const plan = generatePlan(recipe({ parallel: true, days: 100 }), data)
    expect(
      plan.days.every(
        day =>
          day.passages.some(passage => passage.book < 40) &&
          day.passages.some(passage => passage.book >= 40)
      )
    ).toBe(true)
  })

  it('finds the shortest plan under three hours a day', () => {
    const limit = maxDayWords('medium', 'fr')
    const days = minDaysUnder(recipe(), data, limit)!
    expect(heaviestDay(generatePlan(recipe({ days }), data))).toBeLessThanOrEqual(limit)
    expect(heaviestDay(generatePlan(recipe({ days: days - 1 }), data))).toBeGreaterThan(limit)
    // The whole Bible needs about three weeks at three hours a day.
    expect(days).toBeGreaterThan(15)
    expect(days).toBeLessThan(30)
    expect(minutesOf(200, 'medium', 'fr')).toBe(1)
  })
})

describe('custom plan content', () => {
  it('writes whole chapters as one element and parts of chapters as verses', () => {
    expect(
      passagesToSlices([
        { book: 1, chapter: 1, from: 1, to: 31, words: 0 },
        { book: 1, chapter: 2, from: 1, to: 25, words: 0 },
        { book: 1, chapter: 3, from: 1, to: 10, words: 0 },
        { book: 19, chapter: 119, from: 1, to: 22, words: 0 },
        { book: 19, chapter: 23, from: 1, to: 6, words: 0 },
      ])
    ).toEqual([
      { id: '1', type: 'Chapter', chapters: '1|1-2' },
      { id: '2', type: 'Verse', verses: '1|3:1-10' },
      { id: '3', type: 'Verse', verses: '19|119:1-22' },
      { id: '4', type: 'Chapter', chapters: '19|23' },
    ])
  })

  it('builds the same plan from the same recipe', () => {
    const stored: CustomPlanRecipe = {
      generator: CUSTOM_PLAN_GENERATOR,
      title: 'Le Nouveau Testament en 90 jours',
      lang: 'fr',
      ...recipe({ books: PROTESTANT.slice(39), days: 90, dailyPsalm: true }),
      books: PROTESTANT.slice(39),
    }
    const id = newCustomPlanId(0, 0.5)
    expect(isCustomPlanId(id)).toBe(true)
    const plan = buildCustomPlan(id, stored)
    expect(plan).toEqual(buildCustomPlan(id, stored))
    expect(plan).toMatchObject({ kind: 'reading-plan', duration: 90, custom: stored })
    const days = plan.sections[0].readingSlices
    expect(days).toHaveLength(90)
    expect(days[0].id).toBe('d1')
    expect(days[0].slices[0]).toMatchObject({ id: '1', type: 'Chapter', chapters: '40|1-4' })
    expect(days[0].slices.at(-1)).toMatchObject({ type: 'Chapter', chapters: '19|1' })
  })
})

describe('plans read on some weekdays', () => {
  // 7 December 2026 is a Monday.
  const weekdays = [1, 2, 3, 4, 5]

  it('counts reading days only', () => {
    expect(getScheduledPlanDay('2026-12-07', '2026-12-07', weekdays)).toBe(1)
    expect(getScheduledPlanDay('2026-12-07', '2026-12-11', weekdays)).toBe(5)
    // The weekend shows Monday's reading, day 6.
    expect(getScheduledPlanDay('2026-12-07', '2026-12-12', weekdays)).toBe(6)
    expect(getScheduledPlanDay('2026-12-07', '2026-12-13', weekdays)).toBe(6)
    expect(getScheduledPlanDay('2026-12-07', '2026-12-14', weekdays)).toBe(6)
    expect(getScheduledPlanDay('2026-12-07', '2026-12-21', weekdays)).toBe(11)
    expect(getScheduledPlanDay('2026-12-07', '2026-12-06', weekdays)).toBe(0)
    // Starting on a Saturday, day 1 is Monday.
    expect(getScheduledPlanDay('2026-12-05', '2026-12-06', weekdays)).toBe(1)
  })

  it('dates each reading day', () => {
    expect(getPlanDayDate('2026-12-07', 1, weekdays)).toBe('2026-12-07')
    expect(getPlanDayDate('2026-12-07', 5, weekdays)).toBe('2026-12-11')
    expect(getPlanDayDate('2026-12-07', 6, weekdays)).toBe('2026-12-14')
    expect(getPlanDayDate('2026-12-05', 1, weekdays)).toBe('2026-12-07')
    expect(getPlanDayDate('2026-12-07', 30, [0])).toBe('2027-07-04')
    for (let day = 1; day <= 40; day += 1) {
      const date = getPlanDayDate('2026-12-09', day, [0, 3, 6])!
      expect(isPlanReadingDay(date, [0, 3, 6])).toBe(true)
      expect(getScheduledPlanDay('2026-12-09', date, [0, 3, 6])).toBe(day)
    }
  })

  it('reads every day without weekdays, or with all seven', () => {
    expect(getScheduledPlanDay('2026-12-07', '2026-12-13')).toBe(7)
    expect(getScheduledPlanDay('2026-12-07', '2026-12-13', [0, 1, 2, 3, 4, 5, 6])).toBe(7)
    expect(getPlanDayDate('2026-12-07', 7, [])).toBe('2026-12-13')
    expect(isPlanReadingDay('2026-12-12')).toBe(true)
    expect(isPlanReadingDay('2026-12-12', weekdays)).toBe(false)
  })
})
