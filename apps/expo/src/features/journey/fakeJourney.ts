/**
 * Fake reading journals for the « Mon parcours » prototype, in the shape of the real journal
 * (`activity.ts`). Each scenario is a reader the screens must hold: a faithful one, a beginner,
 * one with a day to catch up, one with two, one whose lamp went out. The history is drawn by a seeded random,
 * so a scenario looks the same at every opening of the same day.
 */
import books from '~assets/bible_versions/books-desc'

import { chapterKey, type ActivityDayFlags, type ActivityYearDoc } from './activity'
import { addDays } from './streak'

export type JourneyScenario = 'faithful' | 'beginner' | 'catchUp' | 'catchUpTwo' | 'out'

export const JOURNEY_SCENARIOS: JourneyScenario[] = [
  'faithful',
  'beginner',
  'catchUp',
  'catchUpTwo',
  'out',
]

/** One day of a fake history: the chapters read that day, or other things done with the Word. */
type FakeDay = { chapters: number; other?: keyof ActivityDayFlags }

const seeded = (seed: number) => () => {
  seed = (seed * 9301 + 49297) % 233280
  return seed / 233280
}

const chaptersOf = (book: number) =>
  Array.from({ length: books[book - 1].Chapitres }, (_, index) => chapterKey(book, index + 1))

/**
 * How much of each book the faithful reader has read, from 0 to 1. A few short books are whole;
 * most are read in part, the Gospels and letters more than the Law and the Prophets.
 */
const SHARE_READ: Record<number, number> = {
  1: 0.7,
  2: 0.45,
  3: 0.1,
  4: 0.2,
  5: 0.3,
  6: 0.5,
  7: 0.35,
  8: 1,
  9: 0.45,
  10: 0.35,
  11: 0.3,
  12: 0.2,
  13: 0.15,
  14: 0.15,
  15: 0.3,
  16: 0.4,
  17: 0.5,
  18: 0.25,
  19: 0.6,
  20: 0.55,
  21: 0.4,
  22: 0.3,
  23: 0.35,
  24: 0.2,
  25: 0.4,
  26: 0.15,
  27: 0.5,
  28: 0.25,
  29: 0.3,
  30: 0.4,
  31: 1,
  32: 1,
  33: 0.3,
  34: 0.4,
  35: 0.3,
  36: 0.3,
  37: 0.4,
  38: 0.25,
  39: 0.5,
  40: 0.8,
  41: 1,
  42: 0.75,
  43: 1,
  44: 0.6,
  45: 0.85,
  46: 0.6,
  47: 0.4,
  48: 0.7,
  49: 0.85,
  50: 1,
  51: 0.75,
  52: 0.6,
  53: 0.4,
  54: 0.5,
  55: 0.5,
  56: 0.4,
  57: 1,
  58: 0.45,
  59: 1,
  60: 0.6,
  61: 0.35,
  62: 1,
  63: 1,
  64: 0.5,
  65: 1,
  66: 0.3,
}

/**
 * The order a faithful reader went through the Bible: in runs of a few chapters, here and there,
 * as one reads along a plan, a sermon or a curiosity. Each book gives the share above in runs;
 * the runs are then mixed. John, Mark and some Psalms come back for a second reading.
 */
const readingOrder = () => {
  const random = seeded(1190)
  const runs: string[][] = []
  for (const [book, share] of Object.entries(SHARE_READ)) {
    const chapters = chaptersOf(Number(book))
    let run: string[] = []
    let reading = false
    for (const chapter of chapters) {
      // A run goes on more often than it starts: chapters come in stretches, not one by one.
      reading = share >= 1 || random() < (reading ? 0.85 : share * 0.5)
      if (reading) run.push(chapter)
      if (run.length && (!reading || run.length >= 3 + Math.floor(random() * 6))) {
        runs.push(run)
        run = []
      }
    }
    if (run.length) runs.push(run)
  }
  runs.push(chaptersOf(43).slice(0, 12), chaptersOf(41), chaptersOf(19).slice(22, 34))
  for (let index = runs.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1))
    ;[runs[index], runs[other]] = [runs[other], runs[index]]
  }
  return runs.flat()
}

const READING_ORDER = readingOrder()

/** The days of a long history, ending with the days just before today, oldest first. */
const longHistory = (today: string, recent: FakeDay[], random: () => number) => {
  const days: FakeDay[] = []
  const historyLength = 470
  for (let index = 0; index < historyLength; index++) {
    const daysAgo = historyLength + recent.length - index
    // A record of 41 days in a row, kept from the summer.
    if (daysAgo <= 170 && daysAgo > 129) {
      const draw = random()
      days.push({ chapters: draw < 0.3 ? 3 : draw < 0.7 ? 2 : 1 })
      continue
    }
    // A break of five days before the current lamp.
    if (daysAgo <= 34 && daysAgo > 29) {
      days.push({ chapters: 0 })
      continue
    }
    if (daysAgo <= 29) {
      const draw = random()
      days.push({ chapters: draw < 0.25 ? 3 : draw < 0.6 ? 2 : 1 })
      continue
    }
    const roll = random()
    if (roll < 0.36 - index / 3000) days.push({ chapters: 0 })
    else if (roll < 0.46) days.push({ chapters: 0, other: random() < 0.6 ? 'meditation' : 'plan' })
    else if (roll < 0.62) days.push({ chapters: 1 })
    else if (roll < 0.78) days.push({ chapters: 2 })
    else if (roll < 0.93) days.push({ chapters: 3 })
    else days.push({ chapters: 4 + Math.floor(random() * 4) })
  }
  return [...days, ...recent].map((day, index, all) => ({
    ...day,
    date: addDays(today, index - all.length),
  }))
}

/** Writes the days into yearly documents, reading the chapters of the order one after the other. */
const toDocs = (days: (FakeDay & { date: string })[]) => {
  const docs: Record<string, ActivityYearDoc> = {}
  const queue = READING_ORDER
  let next = 0
  for (const day of days) {
    const doc = (docs[day.date.slice(0, 4)] ??= { days: {}, chapters: {} })
    if (day.other) doc.days[day.date] = { ...doc.days[day.date], [day.other]: true }
    for (let read = 0; read < day.chapters; read++) {
      // Once the whole order is read, the reader starts it again: the recent days never run dry.
      const key = queue[next++ % queue.length]
      doc.chapters[key] = { ...doc.chapters[key], [day.date]: true }
      doc.days[day.date] = { ...doc.days[day.date], read: true }
    }
  }
  return Object.keys(docs)
    .sort()
    .map(year => docs[year])
}

const RECENT: Record<Exclude<JourneyScenario, 'beginner'>, FakeDay[]> = {
  // Six days ago read; a day covered by a reserve; two days read; a day caught up the next day
  // by a second chapter; today still to read.
  faithful: [
    { chapters: 1 },
    { chapters: 0 },
    { chapters: 1 },
    { chapters: 1 },
    { chapters: 0 },
    { chapters: 2 },
  ],
  // Yesterday missed: two chapters today keep the lamp whole.
  catchUp: [
    { chapters: 1 },
    { chapters: 1 },
    { chapters: 2 },
    { chapters: 1 },
    { chapters: 1 },
    { chapters: 0 },
  ],
  // The last two days missed: three things today keep the lamp whole.
  catchUpTwo: [
    { chapters: 1 },
    { chapters: 1 },
    { chapters: 1 },
    { chapters: 1 },
    { chapters: 0 },
    { chapters: 0 },
  ],
  // Six days without the Word: the reserves covered two, the lamp went out.
  out: [
    { chapters: 1 },
    { chapters: 1 },
    { chapters: 0 },
    { chapters: 0 },
    { chapters: 0 },
    { chapters: 0 },
    { chapters: 0 },
    { chapters: 0 },
  ],
}

/** The journal of a scenario, as it stands this morning, before today's reading. */
export const fakeJournal = (scenario: JourneyScenario, today: string): ActivityYearDoc[] => {
  if (scenario === 'beginner') {
    return toDocs([
      { date: addDays(today, -2), chapters: 1 },
      { date: addDays(today, -1), chapters: 1, other: 'meditation' },
    ])
  }
  const seed = Number(today.replaceAll('-', '')) % 233280
  return toDocs(longHistory(today, RECENT[scenario], seeded(seed)))
}

/** Adds today's chapters to a journal, as the reading detection would. */
export const withTodayReading = (
  docs: ActivityYearDoc[],
  today: string,
  chapters: string[]
): ActivityYearDoc[] => {
  if (!chapters.length) return docs
  const year = today.slice(0, 4)
  const last = docs[docs.length - 1]
  const current: ActivityYearDoc =
    last && Object.keys(last.days).some(date => date.startsWith(year))
      ? last
      : { days: {}, chapters: {} }
  const updated: ActivityYearDoc = {
    days: { ...current.days, [today]: { ...current.days[today], read: true } },
    chapters: { ...current.chapters },
  }
  for (const key of chapters) updated.chapters[key] = { ...updated.chapters[key], [today]: true }
  return current === last ? [...docs.slice(0, -1), updated] : [...docs, updated]
}
