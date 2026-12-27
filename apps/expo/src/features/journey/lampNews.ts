/**
 * What the lamp has to tell the reader (ADR-0129): the day held, a missed day caught up or covered
 * by a reserve, a reserve earned, and the evenings when it waits. Derived from two computations of
 * the streak, never stored.
 */
import type { ActivityDay } from './activity'
import { addDays, computeStreak, daysBetween, STREAK_RULES, type Streak } from './streak'

export type LampNews =
  /** Today is held, and nothing is left to catch up. */
  | { kind: 'lit'; days: number }
  /** Today is held, and missed days still wait: one more thing for each of them. */
  | { kind: 'litOwing'; days: number; owed: string[] }
  /** Missed days caught up by one more thing done today; `owed` are the ones still waiting. */
  | { kind: 'caught'; dates: string[]; days: number; owed: string[] }
  | { kind: 'reserveEarned'; reserves: number }
  /** Missed days covered by an oil reserve, once their window passed. */
  | { kind: 'reserveUsed'; dates: string[]; days: number; reserves: number }

const owedOf = (streak: Streak) => streak.catchUp.map(item => item.date)

const newlyIn = (before: Streak, after: Streak, state: 'caught' | 'reserve') =>
  Object.keys(after.states)
    .filter(date => after.states[date] === state && before.states[date] !== state)
    .sort()

/**
 * What one thing done on this device (a chapter, the meditation, a plan day) changed in the lamp,
 * both streaks computed for the same day: the day held, or missed days caught up, then a reserve.
 */
export const lampNewsOf = (before: Streak, after: Streak): LampNews[] => {
  const news: LampNews[] = []
  const owed = owedOf(after)
  if (before.status !== 'lit' && after.status === 'lit') {
    news.push(
      owed.length
        ? { kind: 'litOwing', days: after.current, owed }
        : { kind: 'lit', days: after.current }
    )
  } else {
    const caught = newlyIn(before, after, 'caught')
    if (caught.length) news.push({ kind: 'caught', dates: caught, days: after.current, owed })
  }
  if (after.reserves > before.reserves)
    news.push({ kind: 'reserveEarned', reserves: after.reserves })
  return news
}

/**
 * The missed days a reserve covered when their window closed, today or yesterday: what the reader
 * has not been told yet, when they come back. Older ones are history, not news.
 */
export const reservesUsedRecently = (
  streak: Streak,
  today: string,
  catchUpDays = STREAK_RULES.catchUpDays
): string[] =>
  Object.keys(streak.states)
    .filter(date => {
      if (streak.states[date] !== 'reserve') return false
      // A reserve covers a missed day the day after its window, at the turn of the day.
      const used = addDays(date, catchUpDays + 1)
      return daysBetween(used, today) <= 1
    })
    .sort()

/** A notification the lamp plans on a day of the journal, if the reader does nothing until then. */
export type LampAlert =
  | {
      kind: 'evening'
      date: string
      /** Days of the lamp burning that evening. */
      days: number
      /** Missed days that still wait, oldest first. */
      owed: string[]
      /** The missed days whose last chance is this evening. */
      expiring: string[]
      /** Whether the reserves will cover every expiring day if nothing is done. */
      covered: boolean
      /** Things to do that day to hold it and save the expiring days. */
      needed: number
    }
  | { kind: 'reserveUsed'; date: string; dates: string[]; days: number; reserves: number }

/**
 * The lamp's notifications for today and the next days, as if the reader did nothing from now on:
 * each evening the lamp waits, the last evening to catch up a missed day, and the morning a reserve
 * covers one. Anything done later computes them again, and the ones no longer true are withdrawn.
 * Stops once the lamp would be out: there is nothing left to keep.
 */
export const planLampAlerts = (
  days: Record<string, ActivityDay>,
  today: string,
  horizon = 3
): LampAlert[] => {
  const alerts: LampAlert[] = []
  let before = computeStreak(days, addDays(today, -1))
  for (let offset = 0; offset < horizon; offset++) {
    const date = addDays(today, offset)
    const streak = computeStreak(days, date)
    if (streak.status === 'out') break
    const covered = newlyIn(before, streak, 'reserve')
    if (covered.length)
      alerts.push({
        kind: 'reserveUsed',
        date,
        dates: covered,
        days: streak.current,
        reserves: streak.reserves,
      })
    const owed = owedOf(streak)
    const expiring = streak.catchUp.filter(item => item.until === date).map(item => item.date)
    const waiting = streak.status === 'waiting'
    const willCover = expiring.length > 0 && streak.reserves >= expiring.length
    // A held day only needs a word when a missed day is about to be lost for good.
    if (waiting || (expiring.length && !willCover))
      alerts.push({
        kind: 'evening',
        date,
        days: streak.current,
        owed,
        expiring,
        covered: willCover,
        needed: (waiting ? 1 : 0) + (willCover ? 0 : expiring.length),
      })
    before = streak
  }
  return alerts
}
