/**
 * « J'ai lu ailleurs » (ADR-0132): the reader marks chapters read outside the app, in a paper Bible
 * or another application, for today, yesterday, or before (without a date). Pure: what a day holds,
 * what a tap may pick, and the changes to write in the journal.
 */
import {
  type ActivityJournal,
  ELSEWHERE_BEFORE,
  type ElsewhereChange,
  getJournalYear,
} from '~features/reading-journal/journalModel'

import { addDays } from './streak'

export const ELSEWHERE_DAYS = ['today', 'yesterday', 'before'] as const
export type ElsewhereDay = (typeof ELSEWHERE_DAYS)[number]

const dateOf = (day: ElsewhereDay, today: string) =>
  day === 'today' ? today : day === 'yesterday' ? addDays(today, -1) : undefined

/** Whether a mark belongs to a day: « Avant » also holds the dated ones older than yesterday. */
const belongsTo = (when: string, day: ElsewhereDay, today: string) => {
  const date = dateOf(day, today)
  return date === undefined ? when === ELSEWHERE_BEFORE || when < addDays(today, -1) : when === date
}

/** The marks made that a day holds, with the year that keeps each. */
const marksOf = (journal: ActivityJournal, day: ElsewhereDay, today: string) =>
  Object.entries(journal).flatMap(([year, doc]) =>
    Object.entries(doc.elsewhere ?? {}).flatMap(([chapter, marks]) =>
      Object.entries(marks)
        .filter(([when, mark]) => mark.read && belongsTo(when, day, today))
        .map(([when]) => ({ year, chapter, when }))
    )
  )

/** The chapters marked for a day. */
export const chaptersHeld = (journal: ActivityJournal, day: ElsewhereDay, today: string) =>
  new Set(marksOf(journal, day, today).map(mark => mark.chapter))

/**
 * The chapters a mark would change nothing to: read in the app on that day, or, for « Avant », read
 * in the app at any time or already marked for another day.
 */
export const chaptersSettled = (journal: ActivityJournal, day: ElsewhereDay, today: string) => {
  const settled = new Set<string>()
  const date = dateOf(day, today)
  for (const doc of Object.values(journal)) {
    for (const [chapter, dates] of Object.entries(doc.chapters))
      if (date === undefined ? Object.keys(dates).length : dates[date]) settled.add(chapter)
  }
  if (date === undefined) {
    for (const other of ['today', 'yesterday'] as const)
      chaptersHeld(journal, other, today).forEach(chapter => settled.add(chapter))
  }
  chaptersHeld(journal, day, today).forEach(chapter => settled.delete(chapter))
  return settled
}

const toggled = (keys: ReadonlySet<string>, key: string) => {
  const next = new Set(keys)
  if (!next.delete(key)) next.add(key)
  return next
}

/** What the day holds once the picks are saved: each one marks a chapter, or takes it back. */
export const heldAfter = (held: ReadonlySet<string>, picks: ReadonlySet<string>) =>
  [...picks].reduce<ReadonlySet<string>>(toggled, held)

/** A tap on a chapter: picked, or no longer. Nothing for a chapter the day already knows. */
export const togglePick = (
  picks: ReadonlySet<string>,
  key: string,
  settled: ReadonlySet<string>
): ReadonlySet<string> => (settled.has(key) ? picks : toggled(picks, key))

/**
 * « Tout le livre »: the picks that leave every chapter of the book marked, or none of them once
 * they all are. Undefined when the day already knows them all: there is nothing to offer.
 */
export const pickBook = (
  picks: ReadonlySet<string>,
  book: string[],
  held: ReadonlySet<string>,
  settled: ReadonlySet<string>
): { marks: boolean; picks: ReadonlySet<string> } | undefined => {
  const keys = book.filter(key => !settled.has(key))
  if (!keys.length) return undefined
  const after = heldAfter(held, picks)
  const marks = keys.some(key => !after.has(key))
  const next = new Set(picks)
  for (const key of keys) {
    if (held.has(key) === marks) next.delete(key)
    else next.add(key)
  }
  return { marks, picks: next }
}

/** The changes the picks make for a day: a chapter it holds is taken back, any other is marked. */
export const changesOf = (
  journal: ActivityJournal,
  picks: ReadonlySet<string>,
  day: ElsewhereDay,
  today: string
): ElsewhereChange[] => {
  const held = chaptersHeld(journal, day, today)
  const when = dateOf(day, today) ?? ELSEWHERE_BEFORE
  // A mark without a date is kept in this year's document.
  const year = getJournalYear(when === ELSEWHERE_BEFORE ? today : when)
  return [
    ...marksOf(journal, day, today)
      .filter(mark => picks.has(mark.chapter))
      .map(mark => ({ ...mark, read: false })),
    ...[...picks]
      .filter(chapter => !held.has(chapter))
      .map(chapter => ({ year, chapter, when, read: true })),
  ]
}

/**
 * The picks once the reader chooses another day: the chapters to mark go with them, the ones to
 * take back stay with their day, and those the new day already holds or knows are left out.
 */
export const picksForDay = (
  journal: ActivityJournal,
  picks: ReadonlySet<string>,
  from: ElsewhereDay,
  to: ElsewhereDay,
  today: string
) => {
  const left = chaptersHeld(journal, from, today)
  const held = chaptersHeld(journal, to, today)
  const settled = chaptersSettled(journal, to, today)
  return new Set([...picks].filter(key => !left.has(key) && !held.has(key) && !settled.has(key)))
}
