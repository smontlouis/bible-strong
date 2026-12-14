import type { ActivityDay } from './activity'

/**
 * The lamp (Ps 119:105): days with the Word in a row, kept by the reader's own data and
 * recomputed from it every time, so two devices always agree and nothing about it is stored.
 *
 * - A day counts once one thing is done: a chapter read or heard, the meditation, a plan day.
 * - A missed day can be caught up during the 2 days after it, by one more thing per missed day:
 *   a chapter, the meditation or a plan day (the journal keeps one meditation and one plan day
 *   per day, chapters are counted).
 * - Each week the lamp burns earns an oil reserve, 2 at most. A reserve covers on its own a
 *   missed day that was not caught up, once its window has passed. Reserves are never bought.
 * - No rest day. When the lamp goes out, nothing is lost but the current count: the record and
 *   the days of the year stay.
 */

export type DayState =
  /** Something was done that day. */
  | 'read'
  /** Missed, then caught up by one more thing done on a later day. */
  | 'caught'
  /** Missed, covered by an oil reserve. */
  | 'reserve'
  /** Missed while it could still be caught up. */
  | 'pending'
  /** Missed for good: the lamp went out. */
  | 'missed'
  /** Today, nothing done yet. */
  | 'today'

export type LampStatus =
  /** Today is done. */
  | 'lit'
  /** The lamp burns and waits for today's reading. */
  | 'waiting'
  /** No lamp burns. */
  | 'out'

export type StreakRules = {
  /** Days after a missed day during which it can be caught up. */
  catchUpDays: number
  /** Days of a burning lamp that earn a reserve. */
  reserveEvery: number
  maxReserves: number
}

export const STREAK_RULES: StreakRules = { catchUpDays: 2, reserveEvery: 7, maxReserves: 2 }

export type Streak = {
  status: LampStatus
  /** Days of the current lamp: days read and days caught up. */
  current: number
  record: number
  reserves: number
  /** Days before the next reserve, or null when the reserves are full. */
  nextReserveIn: number | null
  /** The state of every day from the first one with the Word up to today. */
  states: Record<string, DayState>
  /** Missed days that can still be caught up, oldest first, with their last day. */
  catchUp: { date: string; until: string }[]
  /** Days with the Word, by year: never goes down. */
  daysByYear: Record<string, number>
}

const DAY = 24 * 60 * 60 * 1000

const toTime = (date: string) => {
  const [year, month, day] = date.split('-').map(Number)
  return Date.UTC(year, month - 1, day)
}

const toDate = (time: number) => new Date(time).toISOString().slice(0, 10)

export const addDays = (date: string, days: number) => toDate(toTime(date) + days * DAY)

export const daysBetween = (from: string, to: string) =>
  Math.round((toTime(to) - toTime(from)) / DAY)

/** The reader's calendar date: a reading before 3 a.m. counts for the day before. */
export const journeyDate = (now: Date = new Date()) => {
  const shifted = new Date(now.getTime() - 3 * 60 * 60 * 1000)
  const month = `${shifted.getMonth() + 1}`.padStart(2, '0')
  const day = `${shifted.getDate()}`.padStart(2, '0')
  return `${shifted.getFullYear()}-${month}-${day}`
}

const isActive = (day: ActivityDay | undefined) =>
  !!day && (day.kinds.length > 0 || day.chapters > 0)

/** How many things a day holds: its chapters, plus the meditation and a plan day. */
const gestures = (day: ActivityDay) =>
  Math.max(day.chapters, day.kinds.includes('read') || day.kinds.includes('audio') ? 1 : 0) +
  (day.kinds.includes('meditation') ? 1 : 0) +
  (day.kinds.includes('plan') ? 1 : 0)

export const computeStreak = (
  days: Record<string, ActivityDay>,
  today: string,
  rules: StreakRules = STREAK_RULES
): Streak => {
  const daysByYear: Record<string, number> = {}
  const states: Record<string, DayState> = {}
  const activeDates = Object.keys(days)
    .filter(date => date <= today && isActive(days[date]))
    .sort()

  for (const date of activeDates) {
    const year = date.slice(0, 4)
    daysByYear[year] = (daysByYear[year] ?? 0) + 1
  }

  if (!activeDates.length) {
    return {
      status: 'out',
      current: 0,
      record: 0,
      reserves: 0,
      nextReserveIn: rules.reserveEvery,
      states: { [today]: 'today' },
      catchUp: [],
      daysByYear,
    }
  }

  let current = 0
  let record = 0
  let reserves = 0
  let pending: string[] = []
  // The days of the current lamp, to count again what stays lit after it goes out.
  let counted: string[] = []

  const count = (date: string) => {
    const before = current
    current += 1
    counted.push(date)
    // Each full week of the lamp earns a reserve, as long as there is room for it.
    if (Math.floor(current / rules.reserveEvery) > Math.floor(before / rules.reserveEvery)) {
      reserves = Math.min(rules.maxReserves, reserves + 1)
    }
    // A lamp that still owes a missed day is not a record until the day is settled.
    if (!pending.length) record = Math.max(record, current)
  }

  for (let date = activeDates[0]; date <= today; date = addDays(date, 1)) {
    // A missed day whose window has passed: a reserve covers it, or the lamp goes out.
    while (pending.length && daysBetween(pending[0], date) > rules.catchUpDays) {
      const missed = pending.shift() as string
      if (reserves > 0) {
        reserves -= 1
        states[missed] = 'reserve'
        if (!pending.length) record = Math.max(record, current)
        continue
      }
      states[missed] = 'missed'
      // What was read after the missed day still burns: the new lamp starts there.
      counted = counted.filter(day => day > missed)
      current = counted.length
      // A later missed day stays open in the new lamp when a reading came before it; one with
      // nothing read before it had no lamp to keep and is missed with the old one.
      const firstLit = counted[0]
      for (const later of pending) {
        if (!firstLit || later < firstLit) states[later] = 'missed'
      }
      pending = pending.filter(later => firstLit && later > firstLit)
    }

    const day = days[date]
    if (isActive(day)) {
      states[date] = 'read'
      count(date)
      // One more thing (chapter, meditation, plan day) catches up one missed day, oldest first.
      let extra = Math.max(gestures(day), 1) - 1
      while (extra > 0 && pending.length) {
        const missed = pending.shift() as string
        states[missed] = 'caught'
        count(missed)
        extra -= 1
      }
    } else if (date === today) {
      states[date] = 'today'
    } else if (current > 0) {
      // Only a burning lamp has a missed day to catch up.
      states[date] = 'pending'
      pending.push(date)
    }
  }

  // The lamp burning now counts, missed days still open included.
  record = Math.max(record, current)
  const status: LampStatus = states[today] === 'read' ? 'lit' : current > 0 ? 'waiting' : 'out'
  return {
    status,
    current,
    record,
    reserves,
    nextReserveIn:
      reserves >= rules.maxReserves ? null : rules.reserveEvery - (current % rules.reserveEvery),
    states,
    catchUp: pending.map(date => ({ date, until: addDays(date, rules.catchUpDays) })),
    daysByYear,
  }
}
