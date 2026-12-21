/**
 * Watches the lamp for what it has to say at the top of the screen (ADR-0129): what a thing done on
 * this device changed (the day held, a missed day caught up, a reserve earned), and the reserves
 * used while the reader was away. What sync brings from another device is never announced.
 */
import { getDefaultStore } from 'jotai/vanilla'

import { storage } from '~helpers/storage'
import type { RootState } from '~redux/modules/reducer'

import { deriveDays } from './activity'
import { hasJourneyAccess, journeyOpeningAtom } from './journeyOpening'
import { lampNewsOf, reservesUsedRecently } from './lampNews'
import { announceLamp } from './stepAnnouncements'
import { computeStreak, journeyDate } from './streak'

const streakOf = (state: RootState, today: string) =>
  computeStreak(deriveDays(Object.values(state.activity.journal)), today)

const hasAccess = (state: RootState) =>
  hasJourneyAccess(getDefaultStore().get(journeyOpeningAtom), state.user.id || null)

/** Records a thing done here through `record`, and announces what it changed in the lamp. */
export const withLampNews = <T>(getState: () => RootState, record: () => T): T => {
  const before = getState()
  if (!hasAccess(before)) return record()
  const today = journeyDate()
  const previous = streakOf(before, today)
  const result = record()
  const after = getState()
  if (after.activity.journal !== before.activity.journal)
    announceLamp(lampNewsOf(previous, streakOf(after, today)))
  return result
}

/** The missed days already announced as covered by a reserve, on this device, for a reader. */
const reservesKey = (uid: string) => `journey.reservesAnnounced.${uid || 'guest'}`

const readAnnounced = (uid: string): string[] | undefined => {
  const raw = storage.getString(reservesKey(uid))
  if (!raw) return undefined
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter(item => typeof item === 'string') : undefined
  } catch {
    return undefined
  }
}

/**
 * Announces the reserves that covered a missed day today or yesterday, once per day covered. The
 * first look for a reader on this device only takes note of them.
 */
export const checkReservesUsed = (state: RootState, today: string = journeyDate()) => {
  // Nothing to look at before the journal is there (a sign-in whose account has not answered yet).
  if (!hasAccess(state) || !Object.keys(state.activity.journal).length) return
  const uid = state.user.id ?? ''
  const recent = reservesUsedRecently(streakOf(state, today), today)
  const announced = readAnnounced(uid)
  const fresh = announced ? recent.filter(date => !announced.includes(date)) : []
  // Only the recent ones are kept: older days can no longer come back as news.
  storage.set(reservesKey(uid), JSON.stringify(recent))
  if (!fresh.length) return
  const streak = streakOf(state, today)
  announceLamp([
    { kind: 'reserveUsed', dates: fresh, days: streak.current, reserves: streak.reserves },
  ])
}
