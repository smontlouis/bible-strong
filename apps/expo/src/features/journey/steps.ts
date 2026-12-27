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

export type StepFamilyId =
  | 'read'
  | 'keep'
  | 'annotate'
  | 'build'
  | 'deepen'
  | 'meditate'
  | 'persevere'
  | 'meet'

/** What a tier opens: a chapter or a verse in a tab, or another tab of the journey. */
export type StepTarget =
  | { kind: 'passage'; book: number; chapter: number; verse?: number }
  | { kind: 'journey'; tab: 'streak' | 'cards' }
  | { kind: 'study'; id: string }
  | { kind: 'strong'; book: number; reference: string }

type Passage = { book: number; chapter: number; verse: number }

export type StepItem =
  | { kind: 'chapter'; book: number; chapter: number }
  | { kind: 'highlight' | 'note'; book: number; chapter: number; verse: number }
  | { kind: 'study'; title: string; id?: string }
  | ({ kind: 'word'; word: string; strong: string } & Partial<Passage>)
  | ({ kind: 'meditation' } & Partial<Passage>)
  | { kind: 'streak' }
  | { kind: 'card'; name: string }
  /** A level kept after what reached it was deleted. */
  | { kind: 'kept' }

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

/** Nine levels per badge: bronze, silver and gold, three each. */
export const LEVELS = 9

export const STEP_THRESHOLDS: Record<StepFamilyId, number[]> = {
  read: [1, 10, 25, 50, 100, 250, 500, 800, BIBLE_CHAPTERS],
  keep: [1, 10, 25, 50, 100, 250, 500, 1000, 2000],
  // A note asks more than a highlight: its levels come sooner.
  annotate: [1, 5, 10, 25, 50, 100, 250, 500, 1000],
  build: [1, 3, 5, 10, 15, 25, 50, 75, 100],
  deepen: [1, 10, 25, 50, 100, 250, 500, 1000, 2000],
  meditate: [1, 7, 14, 30, 60, 100, 180, 270, 365],
  persevere: [3, 7, 14, 30, 60, 100, 180, 270, 365],
  meet: [1, 10, 25, 50, 100, 150, 200, 275, 330],
}

const targetOf = (item: StepItem): StepTarget | undefined => {
  switch (item.kind) {
    case 'streak':
      return { kind: 'journey', tab: 'streak' }
    case 'card':
      return { kind: 'journey', tab: 'cards' }
    // A study opens itself; the fake ones have nowhere to go.
    case 'study':
      return item.id ? { kind: 'study', id: item.id } : undefined
    case 'chapter':
      return { kind: 'passage', book: item.book, chapter: item.chapter }
    case 'word':
      return /^[GH]/.test(item.strong)
        ? { kind: 'strong', book: item.strong.startsWith('H') ? 1 : 40, reference: item.strong }
        : undefined
    case 'kept':
      return undefined
    default:
      return item.book && item.chapter
        ? { kind: 'passage', book: item.book, chapter: item.chapter, verse: item.verse }
        : undefined
  }
}

export const family = (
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
    next: thresholds.find(
      threshold => threshold > count && !reached.some(tier => tier.threshold === threshold)
    ),
  }
}

/** Read: the date each threshold of distinct chapters was crossed, and the chapter that did it. */
export const readFamily = (chapters: Record<string, ChapterRecord>) => {
  // Only the 66 books count: a deuterocanonical chapter never fills the last stone of Read.
  const firsts = Object.entries(chapters)
    .filter(([key]) => Number(key.split('-')[0]) <= 66)
    // A chapter read « avant », elsewhere, has no date: it fills the map, not the badge.
    .flatMap(([key, { first }]) => (first === undefined ? [] : [{ key, date: first }]))
    .sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? -1 : 1))
  const reached = STEP_THRESHOLDS.read.flatMap(threshold => {
    const crossing = firsts[threshold - 1]
    if (!crossing) return []
    const [book, chapter] = crossing.key.split('-').map(Number)
    return [{ threshold, date: crossing.date, item: { kind: 'chapter' as const, book, chapter } }]
  })
  return family('read', firsts.length, reached)
}

/** Persevere: when the lamp first burned each threshold of days in a row. */
export const persevereFamily = (states: Record<string, DayState>, record: number) => {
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

type FakeMoment = { date: string; item: StepItem }

/**
 * A fake family: its count, and the moments that reached its thresholds in order, as many as the
 * thresholds the count passes.
 */
type FakeFamily = { count: number; moments: FakeMoment[] }

type FakeFamilies = Record<
  'keep' | 'annotate' | 'build' | 'deepen' | 'meditate' | 'meet',
  FakeFamily
>

const note = (date: string, book: number, chapter: number, verse: number): FakeMoment => ({
  date,
  item: { kind: 'note', book, chapter, verse },
})
const highlight = (date: string, book: number, chapter: number, verse: number): FakeMoment => ({
  date,
  item: { kind: 'highlight', book, chapter, verse },
})
const study = (date: string, title: string): FakeMoment => ({
  date,
  item: { kind: 'study', title },
})
const word = (
  date: string,
  lemma: string,
  strong: string,
  book: number,
  chapter: number,
  verse: number
): FakeMoment => ({ date, item: { kind: 'word', word: lemma, strong, book, chapter, verse } })
const meditation = (date: string, book: number, chapter: number, verse: number): FakeMoment => ({
  date,
  item: { kind: 'meditation', book, chapter, verse },
})
const card = (date: string, name: string): FakeMoment => ({ date, item: { kind: 'card', name } })

const FAITHFUL: FakeFamilies = {
  keep: {
    count: 112,
    moments: [
      highlight('2019-02-02', 1, 1, 1),
      highlight('2019-04-17', 19, 23, 4),
      highlight('2019-09-30', 40, 5, 9),
      highlight('2020-06-03', 45, 8, 28),
      highlight('2021-03-12', 43, 3, 16),
    ],
  },
  annotate: {
    count: 25,
    moments: [
      note('2019-03-10', 1, 1, 1),
      note('2020-01-26', 19, 23, 1),
      note('2021-03-12', 43, 3, 16),
      note('2023-09-03', 45, 8, 28),
    ],
  },
  build: {
    count: 7,
    moments: [
      study('2022-01-09', 'Le Psaume 23'),
      study('2023-05-21', 'Les noms de Dieu'),
      study('2025-10-08', 'Le Sabbat dans Hébreux'),
    ],
  },
  deepen: {
    count: 64,
    moments: [
      word('2025-11-03', 'שָׁלוֹם', 'H7965', 4, 6, 26),
      word('2026-02-14', 'λόγος', 'G3056', 43, 1, 1),
      word('2026-06-20', 'חֶסֶד', 'H2617', 19, 136, 1),
      word('2026-11-30', 'ἀγάπη', 'G26', 46, 13, 4),
    ],
  },
  meditate: {
    count: 9,
    moments: [meditation('2026-12-03', 19, 23, 1), meditation('2026-12-09', 19, 119, 105)],
  },
  meet: {
    count: 63,
    moments: [
      card('2026-10-30', 'Adam'),
      card('2026-11-02', 'Abraham'),
      card('2026-11-11', 'Ruth'),
      card('2026-11-21', 'Gédéon'),
    ],
  },
}

const BEGINNER: FakeFamilies = {
  keep: { count: 1, moments: [highlight('2026-12-11', 43, 1, 14)] },
  annotate: { count: 0, moments: [] },
  build: { count: 0, moments: [] },
  deepen: { count: 2, moments: [word('2026-12-10', 'λόγος', 'G3056', 43, 1, 1)] },
  meditate: { count: 1, moments: [meditation('2026-12-12', 19, 23, 1)] },
  meet: { count: 4, moments: [card('2026-12-09', 'Jean-Baptiste')] },
}

const fakeFamily = (id: keyof FakeFamilies, fake: FakeFamily) =>
  family(
    id,
    fake.count,
    STEP_THRESHOLDS[id]
      .filter(threshold => threshold <= fake.count)
      .flatMap((threshold, index) => {
        const moment = fake.moments[index]
        return moment ? [{ threshold, ...moment }] : []
      })
  )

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
    fakeFamily('keep', fake.keep),
    fakeFamily('annotate', fake.annotate),
    fakeFamily('build', fake.build),
    fakeFamily('deepen', fake.deepen),
    fakeFamily('meditate', fake.meditate),
    persevereFamily(states, record),
    fakeFamily('meet', fake.meet),
  ]
}

/** The metal of a badge's frame: bronze for levels 1 to 3, silver for 4 to 6, gold for 7 to 9. */
export type BadgeMetal = 'bronze' | 'silver' | 'gold'

const METALS: BadgeMetal[] = ['bronze', 'silver', 'gold']

/**
 * The rank a badge wears at its level `index` (from 0): the metal of its frame, the chevrons
 * earned in that metal (1 to 3), the stars that ring a gold badge, and the laurel of the ninth.
 */
export const badgeRank = (index: number) => {
  const level = Math.min(Math.max(index, 0), LEVELS - 1) + 1
  const metal = METALS[Math.floor((level - 1) / 3)]
  return { level, metal, pip: ((level - 1) % 3) + 1, laurel: level === LEVELS }
}

export type BadgeRank = ReturnType<typeof badgeRank>

/** The rank a family wears now, or undefined while its first level is still ahead. */
export const familyRank = (family: StepFamily) =>
  family.reached.length > 0 ? badgeRank(family.reached.length - 1) : undefined
