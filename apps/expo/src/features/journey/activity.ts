/**
 * The reading journal as the « Mon parcours » prototype reads it: one document per year, written
 * by idempotent merges (the shape the reading-journal ADR fixes, `features/reading-journal/` once
 * it lands). Days and chapters only hold flags; every count is derived here, never stored.
 */

export type ActivityKind = 'read' | 'audio' | 'meditation' | 'plan'

/** One calendar day: what the reader did with the Word that day. */
export type ActivityDayFlags = Partial<Record<ActivityKind, true>>

/** `users/{uid}/activity/{year}`. */
export type ActivityYearDoc = {
  /** Calendar date (`2026-12-12`) → flags. */
  days: Record<string, ActivityDayFlags>
  /** Chapter key in the app's own numbering (`43-3`) → the dates it was read on. */
  chapters: Record<string, Record<string, true>>
  /** Strong entry → first day opened; level of an Étape → first day reached. */
  words?: Record<string, string>
  steps?: Record<string, string>
}

/** What the streak reads of one day: its kinds, and how many chapters were validated that day. */
export type ActivityDay = { kinds: ActivityKind[]; chapters: number }

export type ChapterRecord = { first: string; last: string; count: number }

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
  }
  return days
}

/** First and last reading of each chapter, and how many days it was read on. */
export const deriveChapters = (docs: ActivityYearDoc[]): Record<string, ChapterRecord> => {
  const records: Record<string, ChapterRecord> = {}
  for (const doc of docs) {
    for (const [key, dates] of Object.entries(doc.chapters)) {
      for (const date of Object.keys(dates)) {
        const record = records[key]
        if (!record) {
          records[key] = { first: date, last: date, count: 1 }
          continue
        }
        record.count += 1
        if (date < record.first) record.first = date
        if (date > record.last) record.last = date
      }
    }
  }
  return records
}
