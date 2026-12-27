/**
 * The reading journal (ADR-0128): what the reader did with the Word, by civil day. One value per
 * civil year, made only of flags, so that merges of two devices or of a replayed write never lose
 * anything. Everything else (first reading, chapters of a day, the Série) is derived from it.
 */

export const ACTIVITY_KINDS = ['read', 'audio', 'meditation', 'plan'] as const
export type ActivityKind = (typeof ACTIVITY_KINDS)[number]

export type ActivityDay = Partial<Record<ActivityKind, true>>

/** A reading elsewhere that has no date: « Avant ». */
export const ELSEWHERE_BEFORE = 'before'

/**
 * What the reader last said of a reading elsewhere: made, or taken back. Unlike the flags of the
 * journal it can be undone, so the later of two marks wins (`at`, ISO time).
 */
export type ElsewhereMark = { read: boolean; at: string }

/** A mark to set or to take back, in the document of a year. */
export type ElsewhereChange = {
  year: string
  chapter: string
  /** A civil date, or `before`. */
  when: string
  read: boolean
}

export type ActivityYear = {
  /** Civil date → what the day held. */
  days: Record<string, ActivityDay>
  /** Chapter key `book-chapter`, in the application's numbering → the dates it was read. */
  chapters: Record<string, Record<string, true>>
  /** Plan id → the civil date it was completed. */
  plans: Record<string, string>
  /** Strong entry (`G3056`, `H7965`) → the civil date it was first opened (« Approfondir »). */
  words?: Record<string, string>
  /** Level of an Étape (`keep:10`) → the civil date it was first reached; kept if items go away. */
  steps?: Record<string, string>
  /**
   * Chapters the reader says they read outside the app (« J'ai lu ailleurs »): chapter key → the
   * civil date, or `before` for a reading without a date → the last thing said of it (ADR-0132).
   */
  elsewhere?: Record<string, Record<string, ElsewhereMark>>
  /**
   * When the reader emptied « Mon parcours » (ISO time). A device that holds an older journal
   * takes the account's in its place instead of writing its own back.
   */
  clearedAt?: string
}

/** The maps of a year that keep the first date of something, never moved later. */
export const FIRST_DATE_FIELDS = ['words', 'steps'] as const
export type FirstDateField = (typeof FIRST_DATE_FIELDS)[number]

/** Civil year (`2026`) → its journal. */
export type ActivityJournal = Record<string, ActivityYear>

/** Something that happened on a day. */
export type ActivityEntry = {
  date: string
  kind: ActivityKind
  /** For `read` and `audio`: the chapter read or heard. */
  chapter?: string
  /** For `plan`: the plan whose last day was completed on that day. */
  completedPlanId?: string
}

/** Reading before this hour counts for the day before. */
export const DAY_START_HOUR = 3

const pad = (value: number) => String(value).padStart(2, '0')

/** The civil day a moment counts for, in the device's time zone. */
export const getJournalDate = (at: Date): string => {
  const day = new Date(at.getTime())
  if (day.getHours() < DAY_START_HOUR) day.setDate(day.getDate() - 1)
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`
}

export const isJournalDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value)

export const getChapterKey = (book: number, chapter: number) => `${book}-${chapter}`

const isChapterKey = (value: string) => /^\d{1,2}-\d{1,3}$/.test(value)

const isFirstDateKey = (value: string) => /^[A-Za-z0-9:_-]{1,40}$/.test(value)

const isElsewhereWhen = (value: string) => value === ELSEWHERE_BEFORE || isJournalDate(value)

const isLaterMark = (mark: ElsewhereMark, than: ElsewhereMark | undefined) =>
  !than || mark.at > than.at

/**
 * The write of marks « lu ailleurs », by year: only the ones that change something. A mark is
 * always later than the one it replaces, even on a device whose clock is behind.
 */
export const getElsewhereWrites = (
  journal: ActivityJournal,
  changes: ElsewhereChange[],
  at: string
): Record<string, Partial<ActivityYear>> => {
  const writes: Record<string, { elsewhere: Record<string, Record<string, ElsewhereMark>> }> = {}
  changes.forEach(({ year, chapter, when, read }) => {
    if (!/^\d{4}$/.test(year) || !isChapterKey(chapter) || !isElsewhereWhen(when)) return
    const current = journal[year]?.elsewhere?.[chapter]?.[when]
    if ((current?.read ?? false) === read) return
    const mark = { read, at }
    if (!isLaterMark(mark, current)) mark.at = new Date(Date.parse(current!.at) + 1).toISOString()
    writes[year] ??= { elsewhere: {} }
    writes[year].elsewhere[chapter] = { ...writes[year].elsewhere[chapter], [when]: mark }
  })
  return writes
}

/**
 * The write of a first date (a Strong entry opened, a level reached): undefined when the year
 * already holds it at that date or earlier.
 */
export const getFirstDateWrite = (
  year: ActivityYear | undefined,
  field: FirstDateField,
  key: string,
  date: string
): Partial<ActivityYear> | undefined => {
  if (!isFirstDateKey(key) || !isJournalDate(date)) return undefined
  const current = year?.[field]?.[key]
  if (current !== undefined && current <= date) return undefined
  return { [field]: { [key]: date } }
}

export const emptyActivityYear = (): ActivityYear => ({ days: {}, chapters: {}, plans: {} })

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)

/** The well-formed entries of a year read from the account, dropping anything else. */
export const parseActivityYear = (value: unknown): ActivityYear => {
  const year = emptyActivityYear()
  if (!isRecord(value)) return year
  if (isRecord(value.days)) {
    Object.entries(value.days).forEach(([date, kinds]) => {
      if (!isJournalDate(date) || !isRecord(kinds)) return
      const day: ActivityDay = {}
      ACTIVITY_KINDS.forEach(kind => {
        if (kinds[kind] === true) day[kind] = true
      })
      if (Object.keys(day).length) year.days[date] = day
    })
  }
  if (isRecord(value.chapters)) {
    Object.entries(value.chapters).forEach(([chapter, dates]) => {
      if (!isChapterKey(chapter) || !isRecord(dates)) return
      const kept = Object.keys(dates).filter(date => isJournalDate(date) && dates[date] === true)
      if (kept.length) year.chapters[chapter] = Object.fromEntries(kept.map(date => [date, true]))
    })
  }
  if (isRecord(value.plans)) {
    Object.entries(value.plans).forEach(([planId, date]) => {
      if (planId && typeof date === 'string' && isJournalDate(date)) year.plans[planId] = date
    })
  }
  if (isRecord(value.elsewhere)) {
    const elsewhere: NonNullable<ActivityYear['elsewhere']> = {}
    Object.entries(value.elsewhere).forEach(([chapter, marks]) => {
      if (!isChapterKey(chapter) || !isRecord(marks)) return
      Object.entries(marks).forEach(([when, mark]) => {
        if (!isElsewhereWhen(when) || !isRecord(mark)) return
        const { read, at } = mark
        if (typeof read !== 'boolean' || typeof at !== 'string' || Number.isNaN(Date.parse(at)))
          return
        elsewhere[chapter] = { ...elsewhere[chapter], [when]: { read, at } }
      })
    })
    if (Object.keys(elsewhere).length) year.elsewhere = elsewhere
  }
  if (typeof value.clearedAt === 'string' && !Number.isNaN(Date.parse(value.clearedAt)))
    year.clearedAt = value.clearedAt
  FIRST_DATE_FIELDS.forEach(field => {
    const map = value[field]
    if (!isRecord(map)) return
    const kept = Object.entries(map).filter(
      (entry): entry is [string, string] =>
        isFirstDateKey(entry[0]) && typeof entry[1] === 'string' && isJournalDate(entry[1])
    )
    if (kept.length) year[field] = Object.fromEntries(kept)
  })
  return year
}

/**
 * The write of one entry: the flags it adds, nothing else. Undefined when the year already holds
 * it, so a repeated event writes nothing.
 */
export const getActivityEntryWrite = (
  year: ActivityYear | undefined,
  { date, kind, chapter, completedPlanId }: ActivityEntry
): Partial<ActivityYear> | undefined => {
  const write: Partial<ActivityYear> = {}
  if (year?.days[date]?.[kind] !== true) write.days = { [date]: { [kind]: true } }
  if (chapter && isChapterKey(chapter) && year?.chapters[chapter]?.[date] !== true)
    write.chapters = { [chapter]: { [date]: true } }
  if (completedPlanId && year?.plans[completedPlanId] === undefined)
    write.plans = { [completedPlanId]: date }
  return Object.keys(write).length ? write : undefined
}

/** Both years together: every flag of either, each plan at its first completion, the later marks. */
export const mergeActivityYears = (
  current: ActivityYear,
  added: Partial<ActivityYear>
): ActivityYear => {
  const days = { ...current.days }
  Object.entries(added.days ?? {}).forEach(([date, kinds]) => {
    days[date] = { ...days[date], ...kinds }
  })
  const chapters = { ...current.chapters }
  Object.entries(added.chapters ?? {}).forEach(([chapter, dates]) => {
    chapters[chapter] = { ...chapters[chapter], ...dates }
  })
  const plans = { ...current.plans }
  Object.entries(added.plans ?? {}).forEach(([planId, date]) => {
    if (plans[planId] === undefined || date < plans[planId]) plans[planId] = date
  })
  const merged: ActivityYear = { days, chapters, plans }
  const clearedAt = [current.clearedAt, added.clearedAt].filter(Boolean).sort().pop()
  if (clearedAt) merged.clearedAt = clearedAt
  if (current.elsewhere || added.elsewhere) {
    const elsewhere = { ...current.elsewhere }
    Object.entries(added.elsewhere ?? {}).forEach(([chapter, marks]) => {
      const kept = { ...elsewhere[chapter] }
      Object.entries(marks).forEach(([when, mark]) => {
        if (isLaterMark(mark, kept[when])) kept[when] = mark
      })
      elsewhere[chapter] = kept
    })
    merged.elsewhere = elsewhere
  }
  FIRST_DATE_FIELDS.forEach(field => {
    if (!current[field] && !added[field]) return
    const map = { ...current[field] }
    Object.entries(added[field] ?? {}).forEach(([key, date]) => {
      if (map[key] === undefined || date < map[key]) map[key] = date
    })
    merged[field] = map
  })
  return merged
}

/** Whether the account's year was emptied after what the device holds: then it replaces it. */
export const isClearedSince = (local: ActivityYear | undefined, remote: ActivityYear) =>
  !!remote.clearedAt && remote.clearedAt > (local?.clearedAt ?? '')

/** What `local` holds that `remote` lacks: the flags to write back to the account. */
export const getMissingActivity = (
  local: ActivityYear,
  remote: ActivityYear
): Partial<ActivityYear> | undefined => {
  const write: Partial<ActivityYear> = {}
  Object.entries(local.days).forEach(([date, kinds]) => {
    ;(Object.keys(kinds) as ActivityKind[]).forEach(kind => {
      if (remote.days[date]?.[kind] === true) return
      write.days ??= {}
      write.days[date] = { ...write.days[date], [kind]: true }
    })
  })
  Object.entries(local.chapters).forEach(([chapter, dates]) => {
    Object.keys(dates).forEach(date => {
      if (remote.chapters[chapter]?.[date] === true) return
      write.chapters ??= {}
      write.chapters[chapter] = { ...write.chapters[chapter], [date]: true }
    })
  })
  Object.entries(local.plans).forEach(([planId, date]) => {
    if (remote.plans[planId] !== undefined && remote.plans[planId] <= date) return
    write.plans ??= {}
    write.plans[planId] = date
  })
  Object.entries(local.elsewhere ?? {}).forEach(([chapter, marks]) => {
    Object.entries(marks).forEach(([when, mark]) => {
      if (!isLaterMark(mark, remote.elsewhere?.[chapter]?.[when])) return
      write.elsewhere ??= {}
      write.elsewhere[chapter] = { ...write.elsewhere[chapter], [when]: mark }
    })
  })
  FIRST_DATE_FIELDS.forEach(field => {
    Object.entries(local[field] ?? {}).forEach(([key, date]) => {
      const known = remote[field]?.[key]
      if (known !== undefined && known <= date) return
      write[field] = { ...write[field], [key]: date }
    })
  })
  return Object.keys(write).length ? write : undefined
}

export const getJournalYear = (date: string) => date.slice(0, 4)

/** The chapters read on each day of a year: the count the Série needs, derived. */
export const getChaptersReadByDay = (year: ActivityYear): Record<string, number> => {
  const counts: Record<string, number> = {}
  Object.values(year.chapters).forEach(dates => {
    Object.keys(dates).forEach(date => {
      counts[date] = (counts[date] ?? 0) + 1
    })
  })
  return counts
}

/** A chapter's readings in a year: first, last and how many days. */
export const getChapterReadings = (year: ActivityYear, chapter: string) => {
  const dates = Object.keys(year.chapters[chapter] ?? {}).sort()
  return dates.length
    ? { first: dates[0], last: dates[dates.length - 1], count: dates.length }
    : undefined
}
