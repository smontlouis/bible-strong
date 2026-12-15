/**
 * Test cases of the « Mon parcours » prototype, one per part, chosen in its menu in development
 * builds: each part (Série, Chapitres lus, Badges, Cartes) can be set on its own over the journal
 * shown, whether a scenario or the reader's own data. Unset, a part keeps what the journal says.
 */
import books from '~assets/bible_versions/books-desc'
import type { CardCatalog } from '~features/entity-cards/cardCatalog'

import { chapterKey, deriveChapters, deriveDays, type ActivityYearDoc } from './activity'
import type { Journey } from './journey'
import { computeStreak, addDays } from './streak'
import {
  family,
  persevereFamily,
  readFamily,
  STEP_THRESHOLDS,
  type StepFamily,
  type StepFamilyId,
  type StepItem,
} from './steps'

export const STREAK_CASES = ['never', 'waiting', 'lit', 'catchUp', 'catchUpTwo', 'out'] as const
export const RESERVE_CASES = [0, 1, 2] as const
export const CHAPTER_CASES = ['none', 'few', 'book', 'half', 'most', 'all'] as const
export const BADGE_CASES = ['none', 'few', 'many', 'all'] as const
export const CARD_CASES = ['none', 'few', 'many', 'all'] as const

export type JourneyCases = {
  streak?: (typeof STREAK_CASES)[number]
  reserves?: (typeof RESERVE_CASES)[number]
  chapters?: (typeof CHAPTER_CASES)[number]
  badges?: (typeof BADGE_CASES)[number]
  cards?: (typeof CARD_CASES)[number]
}

export type JourneyCasePart = keyof JourneyCases

/** A journal of one year doc from the days read (`read`) and the chapters with their date. */
const journalOf = (readDays: string[], chapters: { key: string; date: string }[] = []) => {
  const doc: ActivityYearDoc = { days: {}, chapters: {} }
  for (const date of readDays) doc.days[date] = { read: true }
  for (const { key, date } of chapters) {
    doc.chapters[key] = { ...doc.chapters[key], [date]: true }
    doc.days[date] = { read: true }
  }
  return [doc]
}

/** The days from `from` to `to` days before today, both included (0 is today). */
const span = (today: string, from: number, to: number) =>
  Array.from({ length: from - to + 1 }, (_, index) => addDays(today, -(from - index)))

/** The days read of each case of Série. */
const streakDays = (streak: NonNullable<JourneyCases['streak']>, today: string) => {
  switch (streak) {
    case 'never':
      return []
    case 'waiting':
      return span(today, 20, 1)
    case 'lit':
      return span(today, 20, 0)
    case 'catchUp':
      return span(today, 20, 2)
    case 'catchUpTwo':
      return span(today, 20, 3)
    case 'out':
      // A lamp of 40 days, then nothing: its two reserves spent, it went out three weeks ago.
      return span(today, 70, 31)
  }
}

/** Every chapter of the Bible in its order. */
const BIBLE = books
  .filter(book => book.Numero <= 66)
  .flatMap(book =>
    Array.from({ length: book.Chapitres }, (_, index) => chapterKey(book.Numero, index + 1))
  )

/** The chapters read of each case of Chapitres lus. */
const chapterKeys = (chapters: NonNullable<JourneyCases['chapters']>) => {
  switch (chapters) {
    case 'none':
      return []
    case 'few':
      // A few chapters here and there: Genesis 1–3, Psalm 23, John 1–3.
      return ['1-1', '1-2', '1-3', '19-23', '43-1', '43-2', '43-3']
    case 'book':
      // Mark read through, and a few chapters around it.
      return [...BIBLE.filter(key => key.startsWith('41-')), '1-1', '19-23', '43-3']
    case 'half':
      return BIBLE.filter((_, index) => index % 2 === 0)
    case 'most':
      return BIBLE.filter((_, index) => index % 12 !== 5)
    case 'all':
      return BIBLE
  }
}

const FAMILY_ITEMS: Record<StepFamilyId, StepItem> = {
  read: { kind: 'chapter', book: 43, chapter: 1 },
  keep: { kind: 'highlight', book: 43, chapter: 3, verse: 16 },
  annotate: { kind: 'note', book: 19, chapter: 23, verse: 1 },
  build: { kind: 'study', title: 'Le Psaume 23' },
  deepen: { kind: 'word', word: 'λόγος', strong: 'G3056', book: 43, chapter: 1, verse: 1 },
  meditate: { kind: 'meditation', book: 19, chapter: 23, verse: 1 },
  persevere: { kind: 'streak' },
  meet: { kind: 'card', name: 'Abraham' },
}

/** How many levels each badge has reached in a case of Badges, in the order of the families. */
const LEVELS_BY_CASE: Record<NonNullable<JourneyCases['badges']>, number[]> = {
  none: [0, 0, 0, 0, 0, 0, 0, 0],
  few: [2, 1, 0, 0, 1, 0, 0, 0],
  many: [6, 5, 3, 2, 4, 3, 5, 4],
  all: [9, 9, 9, 9, 9, 9, 9, 9],
}

/** The badges of a case: each family's levels, the newest reached a few days apart up to today. */
const badgeFamilies = (
  badges: NonNullable<JourneyCases['badges']>,
  families: StepFamily[],
  today: string
) =>
  families.map((current, index) => {
    const levels = LEVELS_BY_CASE[badges][index] ?? 0
    const thresholds = STEP_THRESHOLDS[current.id].slice(0, levels)
    const reached = thresholds.map((threshold, level) => ({
      threshold,
      date: addDays(today, -((levels - level) * 9 + index)),
      item: FAMILY_ITEMS[current.id],
    }))
    return family(current.id, thresholds[thresholds.length - 1] ?? 0, reached)
  })

/** The journey with the parts set by the cases. */
export const applyJourneyCases = (journey: Journey, cases: JourneyCases): Journey => {
  const { today } = journey
  let { days, chapters, streak, families } = journey

  if (cases.streak) {
    days = deriveDays(journalOf(streakDays(cases.streak, today)))
    streak = computeStreak(days, today)
    families = families.map(item =>
      item.id === 'persevere' ? persevereFamily(streak.states, streak.record) : item
    )
  }
  if (cases.reserves !== undefined) streak = { ...streak, reserves: cases.reserves }
  if (cases.chapters) {
    const keys = chapterKeys(cases.chapters)
    // Read over the last year, the first chapters longest ago.
    chapters = deriveChapters(
      journalOf(
        [],
        keys.map((key, index) => ({
          key,
          date: addDays(today, -Math.round(((keys.length - index) * 365) / keys.length)),
        }))
      )
    )
    families = families.map(item => (item.id === 'read' ? readFamily(chapters) : item))
  }
  if (cases.badges) families = badgeFamilies(cases.badges, families, today)

  return { ...journey, days, chapters, streak, families }
}

/** The cards collected in a case of Cartes, the latest found first. */
export const casesCollectedCards = (
  cards: NonNullable<JourneyCases['cards']>,
  catalog: CardCatalog
): Record<string, number> => {
  const all = catalog.cards
  const chosen =
    cards === 'none'
      ? []
      : cards === 'few'
        ? all.filter((_, index) => index % 40 === 0).slice(0, 6)
        : cards === 'many'
          ? all.filter((_, index) => index % 3 !== 0)
          : all
  const now = Date.now()
  return Object.fromEntries(chosen.map((card, index) => [card.id, now - index * 3_600_000]))
}
