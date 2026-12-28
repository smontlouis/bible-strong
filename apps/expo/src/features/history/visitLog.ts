import { getJournalDate, isJournalDate } from '~features/reading-journal/journalModel'
import { storage } from '~helpers/storage'
import {
  addHistoryItem,
  getHistoryItemKey,
  migrateHistoryItems,
  type HistoryItem,
  type HistoryItemInput,
} from './historyModel'

/**
 * The visits of each day (ADR-0135). The History keeps an entity at its last visit only, so it
 * cannot tell what a past day held: this log keeps the entities of every day, each at its last
 * visit of that day. It stays on the device, one small value per civil day, so that a visit
 * rewrites its own day and nothing else.
 */

/** The days that hold visits, oldest first. Absent until the log exists. */
const DAYS_KEY = 'historyVisitDays'
const dayKey = (date: string) => `historyVisits:${date}`

const parse = (value: string | undefined): unknown => {
  if (!value) return undefined
  try {
    return JSON.parse(value)
  } catch {
    return undefined
  }
}

/**
 * The days that hold visits, oldest first. A component passes the log's revision
 * (`historyVisitsRevisionAtom`), so that it reads the days again when they change.
 */
export const getVisitDays = (_revision?: number): string[] => {
  const days = parse(storage.getString(DAYS_KEY))
  return Array.isArray(days)
    ? days.filter((day): day is string => typeof day === 'string' && isJournalDate(day))
    : []
}

/** What was on screen on a day, from the latest visit. */
export const getDayVisits = (date: string): HistoryItem[] =>
  migrateHistoryItems(parse(storage.getString(dayKey(date))))

const writeDay = (date: string, items: HistoryItem[]) => {
  const days = getVisitDays()
  if (!items.length) {
    storage.remove(dayKey(date))
    if (days.includes(date)) storage.set(DAYS_KEY, JSON.stringify(days.filter(day => day !== date)))
    return
  }
  // The id and the schema version are built again on reading.
  storage.set(
    dayKey(date),
    JSON.stringify(items.map(({ id: _id, schemaVersion: _version, ...item }) => item))
  )
  if (!days.includes(date)) storage.set(DAYS_KEY, JSON.stringify([...days, date].sort()))
}

/** Starts the log with the days the History still knows, once. */
export const startVisitLog = (history: HistoryItem[]) => {
  if (storage.getString(DAYS_KEY) !== undefined) return
  storage.set(DAYS_KEY, '[]')
  const days: Record<string, HistoryItem[]> = {}
  history.forEach(item => {
    ;(days[getJournalDate(new Date(item.date))] ??= []).push(item)
  })
  Object.entries(days).forEach(([date, items]) => writeDay(date, items))
}

export const recordVisit = (input: HistoryItemInput) => {
  const date = getJournalDate(new Date(input.date))
  writeDay(date, addHistoryItem(getDayVisits(date), input))
}

/** An entry taken out of the History leaves every day too. */
export const removeVisits = (item: HistoryItem) => {
  const key = getHistoryItemKey(item)
  getVisitDays().forEach(date => {
    const visits = getDayVisits(date)
    const kept = visits.filter(visit => getHistoryItemKey(visit) !== key)
    if (kept.length !== visits.length) writeDay(date, kept)
  })
}

export const clearVisits = () => {
  getVisitDays().forEach(date => storage.remove(dayKey(date)))
  storage.set(DAYS_KEY, '[]')
}

/**
 * The visits of a month (`2026-12`), by day, read again when the log's revision changes.
 */
export const getMonthVisits = (month: string, _revision: number): Record<string, HistoryItem[]> =>
  Object.fromEntries(
    getVisitDays()
      .filter(date => date.startsWith(month))
      .map(date => [date, getDayVisits(date)])
  )
