import {
  type ActivityJournal,
  getJournalDate,
  getJournalYear,
} from '~features/reading-journal/journalModel'
import type { HighlightsObj, NotesObj, StudiesObj } from '~redux/modules/user'
import type { WordAnnotationsObj } from '~redux/modules/user/wordAnnotations'
import {
  HISTORY_SCHEMA_VERSION,
  matchesHistoryFilter,
  type HistoryFilter,
  type HistoryItem,
  type HistoryItemInput,
} from './historyModel'

/**
 * What each day of the History's calendar holds (ADR-0135), brought together from what is dated:
 * the reading journal, what the reader highlighted and wrote, and the visits kept by day.
 */

/** How a chapter was gone through: read or heard in the app, read elsewhere, or only opened. */
export type ChapterReading = 'read' | 'heard' | 'elsewhere' | 'opened'

type BaseDayEntry = {
  key: string
  /** When, if known: the journal only knows the day. */ time?: number
}

export type DayEntry = BaseDayEntry &
  (
    | { kind: 'chapter'; item: Extract<HistoryItem, { type: 'verse' }>; reading: ChapterReading }
    /** `made`: a note or a study written that day, not only opened. */
    | { kind: 'visit'; item: Exclude<HistoryItem, { type: 'verse' }>; made?: true }
    /** `version`: the only one the words of an annotation are highlighted in. */
    | { kind: 'highlight'; verseKeys: string[]; version?: string }
    /** The journal says a meditation or a plan's day was completed, without saying which. */
    | { kind: 'done'; what: 'meditation' | 'plan' }
  )

export type HistoryDaySources = {
  journal: ActivityJournal
  highlights: HighlightsObj
  wordAnnotations: WordAnnotationsObj
  notes: NotesObj
  /** The verse a note annotates, as it is read (`Jean 3:16`), when it annotates one. */
  noteReference: (noteId: string) => string | undefined
  studies: StudiesObj
  /** The version a chapter the journal alone knows opens in. */
  version: string
}

const isTime = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0

const dayOf = (time: number) => getJournalDate(new Date(time))

const withMetadata = <T extends HistoryItemInput>(key: string, item: T) => ({
  ...item,
  id: key,
  schemaVersion: HISTORY_SCHEMA_VERSION,
})

/** What says the most of a day comes first: read, written, highlighted, then only opened. */
const rankOf = (entry: DayEntry): number => {
  switch (entry.kind) {
    case 'chapter':
      return { read: 0, heard: 0, elsewhere: 1, opened: 7 }[entry.reading]
    case 'highlight':
      return 4
    case 'done':
      return entry.what === 'meditation' ? 5 : 6
    case 'visit':
      if (entry.made) return entry.item.type === 'study' ? 2 : 3
      if (entry.item.type === 'meditation') return 5
      if (entry.item.type === 'plan') return 6
      return 8
  }
}

/** The entries of a month (`2026-12`), by civil day, each day from what says the most of it. */
export const getMonthEntries = (
  month: string,
  visits: Record<string, HistoryItem[]>,
  sources: HistoryDaySources
): Record<string, DayEntry[]> => {
  const days: Record<string, Map<string, DayEntry>> = {}
  const inMonth = (date: string) => date.startsWith(month)
  const put = (date: string, entry: DayEntry) => {
    if (inMonth(date)) (days[date] ??= new Map()).set(entry.key, entry)
  }

  Object.entries(visits).forEach(([date, items]) =>
    items.forEach(item => {
      if (item.type === 'verse') {
        const key = item.bookIntro
          ? `introduction:${item.book}`
          : `chapter:${item.book}-${item.chapter}`
        put(date, { key, kind: 'chapter', item, reading: 'opened', time: item.date })
      } else {
        const key =
          item.type === 'note'
            ? `note:${item.noteId}`
            : item.type === 'study'
              ? `study:${item.studyId}`
              : item.id
        put(date, { key, kind: 'visit', item, time: item.date })
      }
    })
  )

  const year = sources.journal[getJournalYear(month)]
  const putChapter = (date: string, chapter: string, reading: ChapterReading) => {
    if (!inMonth(date)) return
    const key = `chapter:${chapter}`
    const visit = days[date]?.get(key)
    if (visit?.kind === 'chapter') {
      put(date, { ...visit, reading })
      return
    }
    const [book, number] = chapter.split('-').map(Number)
    const item = withMetadata(key, {
      type: 'verse' as const,
      book,
      chapter: number,
      verse: 1,
      version: sources.version,
      date: new Date(`${date}T12:00:00`).getTime(),
    })
    put(date, { key, kind: 'chapter', item, reading })
  }
  // A reading in the app takes over one made elsewhere on the same day (ADR-0132).
  Object.entries(year?.elsewhere ?? {}).forEach(([chapter, marks]) =>
    Object.entries(marks).forEach(([when, mark]) => {
      if (mark.read) putChapter(when, chapter, 'elsewhere')
    })
  )
  Object.entries(year?.chapters ?? {}).forEach(([chapter, dates]) =>
    Object.keys(dates).forEach(date => {
      const day = year?.days[date]
      putChapter(date, chapter, day?.audio && !day.read ? 'heard' : 'read')
    })
  )
  Object.entries(year?.days ?? {}).forEach(([date, flags]) => {
    if (!inMonth(date)) return
    ;(['meditation', 'plan'] as const).forEach(what => {
      const known = [...(days[date]?.values() ?? [])].some(
        entry => entry.kind === 'visit' && entry.item.type === what
      )
      if (flags[what] && !known) put(date, { key: `done:${what}`, kind: 'done', what })
    })
  })

  // The verses highlighted in one gesture share their time: they make one entry.
  const highlights = new Map<number, { verseKeys: string[]; version?: string }>()
  const addHighlight = (time: unknown, verseKeys: string[], version?: string) => {
    if (!isTime(time) || !inMonth(dayOf(time)) || !verseKeys.length) return
    const known = highlights.get(time)
    highlights.set(time, {
      verseKeys: [...new Set([...(known?.verseKeys ?? []), ...verseKeys])],
      version: known?.version ?? version,
    })
  }
  Object.entries(sources.highlights).forEach(([key, highlight]) =>
    addHighlight(highlight?.date, highlight?.color ? [key] : [])
  )
  Object.values(sources.wordAnnotations).forEach(annotation => {
    // The words a note is attached to are the note's entry.
    if (!annotation?.noteId)
      addHighlight(
        annotation?.date,
        annotation?.ranges?.map(range => range.verseKey) ?? [],
        annotation?.version
      )
  })
  highlights.forEach((highlight, time) =>
    put(dayOf(time), { key: `highlight:${time}`, kind: 'highlight', ...highlight, time })
  )

  Object.entries(sources.notes).forEach(([noteId, note]) => {
    if (!isTime(note?.date) || !inMonth(dayOf(note.date))) return
    const key = `note:${noteId}`
    const item = withMetadata(key, {
      type: 'note' as const,
      noteId,
      title: note.title ?? '',
      reference: sources.noteReference(noteId),
      date: note.date,
    })
    put(dayOf(note.date), { key, kind: 'visit', item, made: true, time: note.date })
  })

  Object.entries(sources.studies).forEach(([studyId, study]) => {
    const key = `study:${studyId}`
    ;[study?.created_at, study?.modified_at].forEach(time => {
      if (!isTime(time)) return
      const item = withMetadata(key, {
        type: 'study' as const,
        studyId,
        title: study.title ?? '',
        date: time,
      })
      put(dayOf(time), { key, kind: 'visit', item, made: true, time })
    })
  })

  return Object.fromEntries(
    Object.entries(days).map(([date, entries]) => [
      date,
      [...entries.values()].sort((a, b) => rankOf(a) - rankOf(b) || (a.time ?? 0) - (b.time ?? 0)),
    ])
  )
}

/** A day's entries as the day went, those without a time last. */
export const inDayOrder = (entries: DayEntry[]): DayEntry[] =>
  [...entries].sort((a, b) => {
    if (a.time === b.time) return 0
    return (a.time ?? Infinity) - (b.time ?? Infinity)
  })

/** The first month that holds something, `current` when nothing is dated before it. */
export const getFirstMonth = (
  current: string,
  visitDays: string[],
  { journal, highlights, wordAnnotations, notes, studies }: HistoryDaySources
): string => {
  let first = current
  const see = (date: string) => {
    if (date.slice(0, 7) < first) first = date.slice(0, 7)
  }
  if (visitDays[0]) see(visitDays[0])
  Object.values(journal).forEach(year => {
    Object.keys(year.days).forEach(see)
    Object.values(year.chapters).forEach(dates => Object.keys(dates).forEach(see))
    Object.values(year.elsewhere ?? {}).forEach(marks =>
      Object.entries(marks).forEach(([when, mark]) => {
        if (mark.read) see(when)
      })
    )
  })
  let oldest = Infinity
  const seeTime = (time: unknown) => {
    if (isTime(time) && time < oldest) oldest = time
  }
  Object.values(highlights).forEach(highlight => seeTime(highlight?.date))
  Object.values(wordAnnotations).forEach(annotation => seeTime(annotation?.date))
  Object.values(notes).forEach(note => seeTime(note?.date))
  Object.values(studies).forEach(study => seeTime(study?.created_at))
  if (oldest !== Infinity) see(dayOf(oldest))
  return first
}

export const matchesDayFilter = (entry: DayEntry, filter: HistoryFilter): boolean => {
  if (filter === 'all') return true
  switch (entry.kind) {
    case 'chapter':
      return filter === 'bible'
    case 'highlight':
      return filter === 'highlight'
    case 'done':
      return filter === 'plan'
    case 'visit':
      return matchesHistoryFilter(entry.item, filter)
  }
}

/** The month in four numbers. What was read elsewhere is shown on its day, not counted. */
export const getMonthRecap = (days: Record<string, DayEntry[]>) => {
  const entries = Object.values(days).flat()
  const count = (test: (entry: DayEntry) => boolean) => entries.filter(test).length
  const made = (type: 'note' | 'study') =>
    new Set(
      entries.flatMap(entry =>
        entry.kind === 'visit' && entry.made && entry.item.type === type ? [entry.key] : []
      )
    ).size
  return {
    chapters: count(
      entry => entry.kind === 'chapter' && (entry.reading === 'read' || entry.reading === 'heard')
    ),
    highlights: count(entry => entry.kind === 'highlight'),
    notes: made('note'),
    studies: made('study'),
  }
}
