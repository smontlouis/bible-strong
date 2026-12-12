/**
 * Fake reading journals for the « Mon parcours » prototype, in the shape of the real journal
 * (`activity.ts`). Each scenario is a reader the screens must hold: a faithful one, a beginner,
 * one with a day to catch up, one whose lamp went out. The history is drawn by a seeded random,
 * so a scenario looks the same at every opening of the same day.
 */
import books from '~assets/bible_versions/books-desc'

import { chapterKey, type ActivityDayFlags, type ActivityYearDoc } from './activity'
import { addDays } from './streak'

export type JourneyScenario = 'faithful' | 'beginner' | 'catchUp' | 'out'

export const JOURNEY_SCENARIOS: JourneyScenario[] = ['faithful', 'beginner', 'catchUp', 'out']

/** One day of a fake history: the chapters read that day, or other things done with the Word. */
type FakeDay = { chapters: number; other?: keyof ActivityDayFlags }

const seeded = (seed: number) => () => {
  seed = (seed * 9301 + 49297) % 233280
  return seed / 233280
}

const chaptersOf = (book: number) =>
  Array.from({ length: books[book - 1].Chapitres }, (_, index) => chapterKey(book, index + 1))

/**
 * The order a faithful reader went through the Bible: the Gospels and letters first, then back
 * to the ones loved most, then further on.
 */
const READING_ORDER = [
  [41, 43, 48, 49, 50, 59, 62, 63, 64, 65, 57, 45, 1],
  [43, 41, 49, 50, 59],
  [40, 42, 44, 19, 20, 46, 51, 58, 60, 66, 2, 6, 8, 32],
  [47, 52, 53, 54, 55, 56, 61, 5, 9, 10, 18, 23, 27, 21, 3, 4, 7, 11, 12, 24, 26],
].flatMap(part => part.flatMap(chaptersOf))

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
    for (let read = 0; read < day.chapters && next < queue.length; read++) {
      const key = queue[next++]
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
