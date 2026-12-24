/**
 * The reading journal as the « Mon parcours » prototype reads it: one document per year, written
 * by idempotent merges (the shape the reading-journal ADR fixes, `features/reading-journal/` once
 * it lands). Days and chapters only hold flags; every count is derived here, never stored.
 */

import { type ActivityYear, ELSEWHERE_BEFORE } from '~features/reading-journal/journalModel'

export type ActivityKind = 'read' | 'audio' | 'meditation' | 'plan'

/** One calendar day: what the reader did with the Word that day. */
export type ActivityDayFlags = Partial<Record<ActivityKind, true>>

/** `users/{uid}/activity/{year}`. */
export type ActivityYearDoc = Pick<ActivityYear, 'elsewhere'> & {
  /** Calendar date (`2026-12-12`) → flags. */
  days: Record<string, ActivityDayFlags>
  /** Chapter key in the app's own numbering (`43-3`) → the dates it was read on. */
  chapters: Record<string, Record<string, true>>
  /** Strong entry → first day opened; level of an Étape → first day reached. */
  words?: Record<string, string>
  steps?: Record<string, string>
}

/**
 * What the streak reads of one day: its kinds, and how many chapters were validated that day. A
 * chapter read outside the app counts without a kind (`isElsewhereDay`).
 */
export type ActivityDay = { kinds: ActivityKind[]; chapters: number }

/**
 * The readings of a chapter: the first and last dates known, and on how many. A chapter only read
 * outside the app is `elsewhere`; without a date (« Avant ») it has no first nor last.
 */
export type ChapterRecord = { first?: string; last?: string; count: number; elsewhere?: true }

const KINDS: ActivityKind[] = ['read', 'audio', 'meditation', 'plan']

export const chapterKey = (book: number, chapter: number) => `${book}-${chapter}`

/** Merges the years of the journal into one view of the days, as the streak needs it. */
export const deriveDays = (docs: ActivityYearDoc[]): Record<string, ActivityDay> => {
  const days: Record<string, ActivityDay> = {}
  const dayOf = (date: string) => (days[date] ??= { kinds: [], chapters: 0 })
  for (const doc of docs) {
    for (const [date, flags] of Object.entries(doc.days)) {
      const day = dayOf(date)
      for (const kind of KINDS) if (flags[kind] && !day.kinds.includes(kind)) day.kinds.push(kind)
    }
    for (const dates of Object.values(doc.chapters)) {
      for (const date of Object.keys(dates)) {
        const day = dayOf(date)
        day.chapters += 1
        if (!day.kinds.includes('read')) day.kinds.push('read')
      }
    }
    for (const [key, marks] of Object.entries(doc.elsewhere ?? {})) {
      for (const [when, mark] of Object.entries(marks)) {
        // Read here on the same day, the chapter already counts once.
        if (!mark.read || when === ELSEWHERE_BEFORE || doc.chapters[key]?.[when]) continue
        dayOf(when).chapters += 1
      }
    }
  }
  return days
}

/** A day held only by chapters read outside the app. */
export const isElsewhereDay = (day: ActivityDay | undefined) =>
  !!day && day.chapters > 0 && day.kinds.length === 0

/**
 * First and last reading of each chapter, and how many days it was read on. A reading in the app
 * takes over one made elsewhere: the chapter is then no longer `elsewhere`.
 */
export const deriveChapters = (docs: ActivityYearDoc[]): Record<string, ChapterRecord> => {
  const records: Record<string, ChapterRecord> = {}
  const addDate = (record: ChapterRecord, date: string) => {
    record.count += 1
    if (record.first === undefined || date < record.first) record.first = date
    if (record.last === undefined || date > record.last) record.last = date
  }
  for (const doc of docs) {
    for (const [key, dates] of Object.entries(doc.chapters)) {
      const record = (records[key] ??= { count: 0 })
      for (const date of Object.keys(dates)) addDate(record, date)
    }
  }
  for (const doc of docs) {
    for (const [key, marks] of Object.entries(doc.elsewhere ?? {})) {
      for (const [when, mark] of Object.entries(marks)) {
        if (!mark.read || doc.chapters[key]?.[when]) continue
        const record = (records[key] ??= { count: 0, elsewhere: true })
        if (when !== ELSEWHERE_BEFORE) addDate(record, when)
      }
    }
  }
  return records
}
