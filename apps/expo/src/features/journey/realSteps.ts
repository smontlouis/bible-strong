/**
 * « Étapes » on the reader's own data (ADR-0128): each family counts what the app already keeps,
 * and each level keeps the day it was reached and what reached it. A level once reached is stored
 * in the journal (`steps`), so it stays when the highlight or the note that reached it is deleted.
 */
import { getJournalDate } from '~features/reading-journal/journalModel'
import type { HighlightsObj, NotesObj, StudiesObj } from '~redux/modules/user'

import type { ActivityYearDoc, ChapterRecord } from './activity'
import {
  family,
  persevereFamily,
  readFamily,
  STEP_THRESHOLDS,
  type StepFamily,
  type StepFamilyId,
  type StepItem,
} from './steps'
import type { DayState } from './streak'

/** What the families read of the reader's data, outside the journal. */
export type StepSources = {
  highlights: HighlightsObj
  notes: NotesObj
  /** The first verse a note annotates (`43-3-16`), when it annotates one. */
  noteVerse: (noteId: string) => string | undefined
  studies: StudiesObj
  /** Card id → when it was collected. */
  cards: Record<string, number>
  /** The name a card is shown under, from the catalog, when the catalog is known. */
  cardLabel?: (cardId: string) => string | undefined
}

type Moment = { date: string; item: StepItem }

const byDate = (a: Moment, b: Moment) => (a.date === b.date ? 0 : a.date < b.date ? -1 : 1)

const dayOf = (time: number) => getJournalDate(new Date(time))

const isTime = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0

const verseOf = (key: string | undefined) => {
  const [book, chapter, verse] = (key ?? '').split('-').map(Number)
  return book && chapter && verse ? { book, chapter, verse } : undefined
}

/**
 * A card id is the entity's unique name, with its stage after a tilde: « Samuel@1Sa.1.20 Heb~enfant ».
 * Without the catalog, the name before the reference stands for the card.
 */
const cardName = (id: string) => {
  const base = id.split(/[~:]/)[0].split('@')[0].replace(/[_-]+/g, ' ').trim()
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : id
}

/**
 * A family from the moments that count, oldest first, and the levels the journal kept: the n-th
 * moment reaches threshold n; a kept level stays reached even with fewer moments now.
 */
const countedFamily = (
  id: StepFamilyId,
  moments: Moment[],
  kept: Record<string, string>
): StepFamily => {
  const sorted = [...moments].sort(byDate)
  const reached = STEP_THRESHOLDS[id].flatMap(threshold => {
    const moment = sorted[threshold - 1]
    const keptDate = kept[`${id}:${threshold}`]
    if (moment)
      return [
        {
          threshold,
          date: keptDate && keptDate < moment.date ? keptDate : moment.date,
          item: moment.item,
        },
      ]
    if (keptDate) return [{ threshold, date: keptDate, item: { kind: 'kept' as const } }]
    return []
  })
  return family(id, sorted.length, reached)
}

/** Every first date of a field, over the years of the journal, at its earliest. */
const firstDates = (docs: ActivityYearDoc[], field: 'words' | 'steps') => {
  const dates: Record<string, string> = {}
  docs.forEach(doc => {
    Object.entries(doc[field] ?? {}).forEach(([key, date]) => {
      if (dates[key] === undefined || date < dates[key]) dates[key] = date
    })
  })
  return dates
}

export const computeRealStepFamilies = ({
  docs,
  chapters,
  states,
  record,
  sources,
}: {
  docs: ActivityYearDoc[]
  chapters: Record<string, ChapterRecord>
  states: Record<string, DayState>
  record: number
  sources: StepSources
}): StepFamily[] => {
  const kept = firstDates(docs, 'steps')

  // Garder: highlights only (a colour or an underline on a verse), notes and links apart.
  const highlights: Moment[] = Object.entries(sources.highlights).flatMap(([key, highlight]) => {
    const verse = verseOf(key)
    return verse && isTime(highlight?.date) && highlight.color
      ? [{ date: dayOf(highlight.date), item: { kind: 'highlight' as const, ...verse } }]
      : []
  })

  // Annoter: notes, each on the first verse it annotates.
  const notes: Moment[] = Object.entries(sources.notes).flatMap(([id, note]) => {
    if (!isTime(note?.date)) return []
    const verse = verseOf(sources.noteVerse(id))
    return [
      {
        date: dayOf(note.date),
        item: verse ? { kind: 'note' as const, ...verse } : { kind: 'kept' as const },
      },
    ]
  })

  // Construire: studies, by the day they were begun (or last edited, for an old one with no start).
  const studies: Moment[] = Object.entries(sources.studies).flatMap(([id, study]) => {
    const time = isTime(study?.created_at) ? study.created_at : study?.modified_at
    return isTime(time)
      ? [{ date: dayOf(time), item: { kind: 'study' as const, title: study.title, id } }]
      : // Counted all the same, as of today, the last of the list.
        [
          {
            date: dayOf(Date.now()),
            item: { kind: 'study' as const, title: study?.title ?? '', id },
          },
        ]
  })

  // Approfondir: Strong entries, by the first day each was opened.
  const words: Moment[] = Object.entries(firstDates(docs, 'words')).map(([code, date]) => ({
    date,
    item: { kind: 'word' as const, word: code, strong: code },
  }))

  // Méditer: days the meditation of the day was followed to its end.
  const meditations: Moment[] = docs.flatMap(doc =>
    Object.entries(doc.days)
      .filter(([, flags]) => flags.meditation)
      .map(([date]) => ({ date, item: { kind: 'meditation' as const } }))
  )

  // Rencontrer: the cards of the album, by the day each was collected.
  const cards: Moment[] = Object.entries(sources.cards).flatMap(([id, collectedAt]) =>
    isTime(collectedAt)
      ? [
          {
            date: dayOf(collectedAt),
            item: { kind: 'card' as const, name: sources.cardLabel?.(id) ?? cardName(id) },
          },
        ]
      : []
  )

  const withKept = (base: StepFamily) => {
    const reached = new Set(base.reached.map(tier => tier.threshold))
    const extra = STEP_THRESHOLDS[base.id].filter(
      threshold => !reached.has(threshold) && kept[`${base.id}:${threshold}`]
    )
    if (!extra.length) return base
    const tiers = [
      ...[...base.reached].reverse(),
      ...extra.map(threshold => ({
        threshold,
        date: kept[`${base.id}:${threshold}`],
        item: { kind: 'kept' as const },
      })),
    ].sort((a, b) => a.threshold - b.threshold)
    return family(base.id, base.count, tiers)
  }

  return [
    withKept(readFamily(chapters)),
    countedFamily('keep', highlights, kept),
    countedFamily('annotate', notes, kept),
    countedFamily('build', studies, kept),
    countedFamily('deepen', words, kept),
    countedFamily('meditate', meditations, kept),
    withKept(persevereFamily(states, record)),
    countedFamily('meet', cards, kept),
  ]
}

/** The levels reached now that the journal does not keep yet: written once each, never removed. */
export const newlyReachedSteps = (families: StepFamily[], docs: ActivityYearDoc[]) => {
  const kept = firstDates(docs, 'steps')
  return families.flatMap(item =>
    item.reached
      .filter(tier => tier.item.kind !== 'kept' && !kept[`${item.id}:${tier.threshold}`])
      .map(tier => ({ key: `${item.id}:${tier.threshold}`, date: tier.date }))
  )
}
