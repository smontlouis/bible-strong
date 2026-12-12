/**
 * « Étapes »: dated moments of the reader's study, one family per verb of the study, each tier
 * keeping the date it was reached and what reached it (Jos 4:6-7). Read and Persevere come from
 * the journal; the others are fake in the prototype, where the real version would count the
 * highlights, notes, studies, Strong words, meditations and cards the app already keeps.
 */
import books, { type Book } from '~assets/bible_versions/books-desc'

import type { ChapterRecord } from './activity'
import type { JourneyScenario } from './fakeJourney'
import type { DayState } from './streak'

export type StepFamilyId = 'read' | 'keep' | 'build' | 'deepen' | 'meditate' | 'persevere' | 'meet'

/** What a tier opens: a chapter or a verse in a tab, or another tab of the journey. */
export type StepTarget =
  | { kind: 'passage'; book: number; chapter: number; verse?: number }
  | { kind: 'journey'; tab: 'streak' | 'cards' }

export type StepItem =
  | { kind: 'chapter'; book: number; chapter: number }
  | { kind: 'highlight' | 'note'; book: number; chapter: number; verse: number }
  | { kind: 'study'; title: string }
  | { kind: 'word'; word: string; strong: string; book: number; chapter: number; verse: number }
  | { kind: 'meditation'; book: number; chapter: number; verse: number }
  | { kind: 'streak' }
  | { kind: 'card'; name: string }

export type StepTier = { threshold: number; date: string; item: StepItem; target?: StepTarget }

export type StepFamily = {
  id: StepFamilyId
  count: number
  thresholds: number[]
  reached: StepTier[]
  /** The next threshold, or undefined once every stone is laid. */
  next?: number
}

/** The chapters of the Bible in the app's numbering: 1 190, Joel having 4 chapters as in the LSG. */
export const BIBLE_CHAPTERS = (books as readonly Book[])
  .filter(book => book.Numero <= 66)
  .reduce((sum, book) => sum + book.Chapitres, 0)

export const STEP_THRESHOLDS: Record<StepFamilyId, number[]> = {
  read: [10, 50, 100, 250, 500, BIBLE_CHAPTERS],
  keep: [1, 10, 50, 100, 250, 500, 1000],
  build: [1, 5, 10, 25, 50],
  deepen: [10, 50, 100, 250, 500],
  meditate: [7, 30, 100, 365],
  persevere: [7, 30, 100, 365],
  meet: [10, 50, 100, 330],
}

const targetOf = (item: StepItem): StepTarget | undefined => {
  switch (item.kind) {
    case 'streak':
      return { kind: 'journey', tab: 'streak' }
    case 'card':
      return { kind: 'journey', tab: 'cards' }
    // A study would open itself; the fake ones have nowhere to go.
    case 'study':
      return undefined
    case 'chapter':
      return { kind: 'passage', book: item.book, chapter: item.chapter }
    default:
      return { kind: 'passage', book: item.book, chapter: item.chapter, verse: item.verse }
  }
}

const family = (
  id: StepFamilyId,
  count: number,
  reached: { threshold: number; date: string; item: StepItem }[]
): StepFamily => {
  const thresholds = STEP_THRESHOLDS[id]
  return {
    id,
    count,
    thresholds,
    // Newest first: the last stone laid heads the list.
    reached: reached.map(tier => ({ ...tier, target: targetOf(tier.item) })).reverse(),
    next: thresholds.find(threshold => threshold > count),
  }
}

/** Read: the date each threshold of distinct chapters was crossed, and the chapter that did it. */
const readFamily = (chapters: Record<string, ChapterRecord>) => {
  const firsts = Object.entries(chapters)
    .map(([key, record]) => ({ key, date: record.first }))
    .sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? -1 : 1))
  const reached = STEP_THRESHOLDS.read.flatMap(threshold => {
    const crossing = firsts[threshold - 1]
    if (!crossing) return []
    const [book, chapter] = crossing.key.split('-').map(Number)
    return [{ threshold, date: crossing.date, item: { kind: 'chapter' as const, book, chapter } }]
  })
  return family('read', firsts.length, reached)
}

/** Persevere: when the lamp first burned 7, 30, 100 or 365 days in a row. */
const persevereFamily = (states: Record<string, DayState>, record: number) => {
  const reached: { threshold: number; date: string; item: StepItem }[] = []
  let run = 0
  for (const date of Object.keys(states).sort()) {
    const state = states[date]
    if (state === 'missed') run = 0
    else if (state === 'read' || state === 'caught') run += 1
    for (const threshold of STEP_THRESHOLDS.persevere) {
      if (run === threshold && !reached.some(tier => tier.threshold === threshold))
        reached.push({ threshold, date, item: { kind: 'streak' } })
    }
  }
  return family('persevere', record, reached)
}

type FakeFamilies = Record<
  'keep' | 'build' | 'deepen' | 'meditate' | 'meet',
  { count: number; reached: { threshold: number; date: string; item: StepItem }[] }
>

const FAITHFUL: FakeFamilies = {
  keep: {
    count: 137,
    reached: [
      {
        threshold: 1,
        date: '2019-02-02',
        item: { kind: 'note', book: 1, chapter: 1, verse: 1 },
      },
      {
        threshold: 10,
        date: '2019-04-17',
        item: { kind: 'highlight', book: 19, chapter: 23, verse: 4 },
      },
      {
        threshold: 50,
        date: '2020-06-03',
        item: { kind: 'highlight', book: 45, chapter: 8, verse: 28 },
      },
      {
        threshold: 100,
        date: '2021-03-12',
        item: { kind: 'note', book: 43, chapter: 3, verse: 16 },
      },
    ],
  },
  build: {
    count: 7,
    reached: [
      { threshold: 1, date: '2022-01-09', item: { kind: 'study', title: 'Le Psaume 23' } },
      {
        threshold: 5,
        date: '2025-10-08',
        item: { kind: 'study', title: 'Le Sabbat dans Hébreux' },
      },
    ],
  },
  deepen: {
    count: 64,
    reached: [
      {
        threshold: 10,
        date: '2026-02-14',
        item: { kind: 'word', word: 'λόγος', strong: 'G3056', book: 43, chapter: 1, verse: 1 },
      },
      {
        threshold: 50,
        date: '2026-11-30',
        item: { kind: 'word', word: 'ἀγάπη', strong: 'G26', book: 46, chapter: 13, verse: 4 },
      },
    ],
  },
  meditate: {
    count: 9,
    reached: [
      {
        threshold: 7,
        date: '2026-12-09',
        item: { kind: 'meditation', book: 19, chapter: 119, verse: 105 },
      },
    ],
  },
  meet: {
    count: 63,
    reached: [
      { threshold: 10, date: '2026-11-02', item: { kind: 'card', name: 'Abraham' } },
      { threshold: 50, date: '2026-11-21', item: { kind: 'card', name: 'Gédéon' } },
    ],
  },
}

const BEGINNER: FakeFamilies = {
  keep: {
    count: 1,
    reached: [
      {
        threshold: 1,
        date: '2026-12-11',
        item: { kind: 'highlight', book: 43, chapter: 1, verse: 14 },
      },
    ],
  },
  build: { count: 0, reached: [] },
  deepen: { count: 2, reached: [] },
  meditate: { count: 1, reached: [] },
  meet: { count: 4, reached: [] },
}

export const computeStepFamilies = ({
  scenario,
  chapters,
  states,
  record,
}: {
  scenario: JourneyScenario
  chapters: Record<string, ChapterRecord>
  states: Record<string, DayState>
  record: number
}): StepFamily[] => {
  const fake = scenario === 'beginner' ? BEGINNER : FAITHFUL
  return [
    readFamily(chapters),
    family('keep', fake.keep.count, fake.keep.reached),
    family('build', fake.build.count, fake.build.reached),
    family('deepen', fake.deepen.count, fake.deepen.reached),
    family('meditate', fake.meditate.count, fake.meditate.reached),
    persevereFamily(states, record),
    family('meet', fake.meet.count, fake.meet.reached),
  ]
}

/** The metal of a badge: bronze, silver and gold share the first tiers, the crown is the last. */
export type BadgeMetal = 'bronze' | 'silver' | 'gold' | 'crown'

/**
 * The rank a family's badge wears once its tier `index` (from 0) of `total` is reached. The last
 * tier is always the crown; the tiers before it are shared between bronze, silver and gold, the
 * earlier metals taking the extra tier. `pip` counts the stripes earned in that metal, out of
 * `pips`, like the stripes of a rank.
 */
export const badgeRank = (index: number, total: number) => {
  if (index >= total - 1) return { metal: 'crown' as BadgeMetal, pip: 1, pips: 1 }
  const before = total - 1
  const sizes = [0, 1, 2].map(slot => Math.floor(before / 3) + (slot < before % 3 ? 1 : 0))
  const metals: BadgeMetal[] = ['bronze', 'silver', 'gold']
  let start = 0
  for (let slot = 0; slot < 3; slot++) {
    if (index < start + sizes[slot])
      return { metal: metals[slot], pip: index - start + 1, pips: sizes[slot] }
    start += sizes[slot]
  }
  return { metal: 'gold' as BadgeMetal, pip: sizes[2], pips: sizes[2] }
}

export type BadgeRank = ReturnType<typeof badgeRank>

/** The rank a family wears now, or undefined while its first tier is still ahead. */
export const familyRank = (family: StepFamily) =>
  family.reached.length > 0
    ? badgeRank(family.reached.length - 1, family.thresholds.length)
    : undefined
