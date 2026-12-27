/**
 * The answers of « Créer mon plan » while the reader goes through its steps, and what they give:
 * the recipe, the title, the minutes a day and the verdict on the pace.
 */
import type { TFunction } from 'i18next'
import type { CustomPlanRecipe } from '~common/types'
import { getBook } from '~helpers/bibleBookCatalog'
import {
  COMFORTABLE_MINUTES,
  CUSTOM_PLAN_GENERATOR,
  DEMANDING_MINUTES,
  generateCustomPlan,
  getGeneratorData,
  hasWordCounts,
  MAX_DAY_MINUTES,
  maxDayWords,
  minutesOf,
  type ReadingSpeed,
} from './customPlan'
import {
  composedBooks,
  composedRecipe,
  compositionInBooks,
  EMPTY_COMPOSITION,
  recipeComposition,
  type Composition,
} from './composition'
import { heaviestDay, minDaysUnder, type GeneratedPlan } from './generator'
import { decodePassages } from './passages'

export type BookPreset = 'all' | 'new' | 'old' | 'gospels' | 'deutero'

export interface CustomPlanDraft {
  /** The Bible the plan is read in: it decides which books there are to choose. */
  version: string
  books: number[]
  /** The reader picks the books one by one (« Choisir mes livres »), not a ready-made set. */
  ownBooks: boolean
  /** « Composer passage par passage »: the plan reads this list, instead of `books` in `order`. */
  composing: boolean
  composition: Composition
  order: CustomPlanRecipe['order']
  split: CustomPlanRecipe['split']
  days: number
  /** Days of the week the plan is read on, 0 Sunday to 6 Saturday. */
  weekdays: number[]
  /** The first day, a civil date. */
  startDate: string
  dailyPsalm: boolean
  dailyProverb: boolean
  speed: ReadingSpeed
  /** The name the reader gave the plan; empty, the plan takes the title made from the choices. */
  name: string
}

export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6]
export const WEEKDAYS_ONLY = [1, 2, 3, 4, 5]
export const NOT_SUNDAY = [1, 2, 3, 4, 5, 6]

export const DURATION_PRESETS = [7, 30, 90, 180, 365, 730]

const isNewTestament = (book: number) => book >= 40 && book <= 66
const isDeutero = (book: number) => book >= 67 && book <= 73

/** The books a reader can choose: those of their Bible that the word table holds. */
export const choosableBooks = (canon: readonly number[]) => canon.filter(hasWordCounts)

export const presetBooks = (preset: BookPreset, canon: readonly number[]): number[] => {
  const books = choosableBooks(canon)
  switch (preset) {
    case 'all':
      return books
    case 'new':
      return books.filter(isNewTestament)
    case 'old':
      return books.filter(book => !isNewTestament(book))
    case 'gospels':
      return books.filter(book => book >= 40 && book <= 43)
    case 'deutero':
      return books.filter(isDeutero)
  }
}

/**
 * Whether the Bible holds the books of a set: a Bible with one Testament (Parole vivante, the
 * Septuagint) has no whole Bible to offer, nor the books of the other Testament.
 */
const presetAvailable = (preset: BookPreset, canon: readonly number[]) => {
  const books = presetBooks(preset, canon)
  return preset === 'all'
    ? books.some(isNewTestament) && books.some(book => !isNewTestament(book))
    : books.length > 0
}

/** The sets of books a Bible offers: only those it holds. */
export const presetsFor = (canon: readonly number[]): BookPreset[] =>
  (['all', 'new', 'old', 'gospels', 'deutero'] as const).filter(preset =>
    presetAvailable(preset, canon)
  )

export const presetOf = (books: readonly number[], canon: readonly number[]) =>
  presetsFor(canon).find(preset => {
    const expected = presetBooks(preset, canon)
    return expected.length === books.length && expected.every(book => books.includes(book))
  })

/**
 * « Choisir mes livres »: from a ready-made set, the reader starts on an empty selection; back on
 * their own books, they find them as they left them.
 */
export const startOwnBooks = (
  draft: Pick<CustomPlanDraft, 'books' | 'ownBooks'>
): Pick<CustomPlanDraft, 'books' | 'ownBooks'> => ({
  books: draft.ownBooks ? draft.books : [],
  ownBooks: true,
})

/**
 * The books once the reader picks another Bible (`before` and `after` are the books of each):
 * the same set when it has one there, else the chosen books it still holds, else the whole of it.
 * Books picked one by one (`own`) stay the reader's: only those the Bible lacks go, even if none
 * is left.
 */
export const booksInVersion = (
  books: readonly number[],
  before: readonly number[],
  after: readonly number[],
  own = false
): number[] => {
  const held = choosableBooks(after).filter(book => books.includes(book))
  if (own) return held
  const preset = presetOf(books, before)
  const kept = preset && presetsFor(after).includes(preset) ? presetBooks(preset, after) : held
  return kept.length ? kept : presetBooks('all', after)
}

/** The draft once the reader picks another Bible: what it lacks goes. */
export const draftInVersion = (
  draft: CustomPlanDraft,
  version: string,
  before: readonly number[],
  after: readonly number[]
): CustomPlanDraft => ({
  ...draft,
  version,
  books: booksInVersion(draft.books, before, after, draft.ownBooks),
  composition: compositionInBooks(draft.composition, choosableBooks(after)),
  // The daily psalm and proverb are read in the plan's Bible: gone if it lacks them.
  dailyPsalm: draft.dailyPsalm && after.includes(19),
  dailyProverb: draft.dailyProverb && after.includes(20),
})

export const defaultDraft = (
  version: string,
  canon: readonly number[],
  startDate: string
): CustomPlanDraft => ({
  version,
  books: presetBooks('all', canon),
  ownBooks: false,
  composing: false,
  composition: EMPTY_COMPOSITION,
  order: 'canonical',
  split: 'length',
  days: 365,
  weekdays: EVERY_DAY,
  startDate,
  name: '',
  dailyPsalm: false,
  dailyProverb: false,
  speed: 'medium',
})

export type PlanExtra = 'psalm' | 'proverb'

/**
 * What a Bible can add to each day: no psalm or proverb in a New Testament. A Bible that offers
 * none skips the step. (The recipe's `parallel` reading stays in the generator for plans built
 * before the wizard stopped offering it.)
 */
export const extrasFor = (canon: readonly number[]): PlanExtra[] => {
  const extras: PlanExtra[] = []
  if (canon.includes(19)) extras.push('psalm')
  if (canon.includes(20)) extras.push('proverb')
  return extras
}

/** Whether the draft holds something to read. */
export const hasReading = (draft: CustomPlanDraft) =>
  draft.composing ? draft.composition.lines.length > 0 : draft.books.length > 0

export const draftRecipe = (
  draft: CustomPlanDraft,
  lang: CustomPlanRecipe['lang'],
  title: string
): CustomPlanRecipe => ({
  generator: CUSTOM_PLAN_GENERATOR,
  title,
  lang,
  ...(draft.composing
    ? {
        books: composedBooks(draft.composition.lines),
        order: 'canonical',
        split: 'length',
        ...composedRecipe(getGeneratorData().words, draft.composition, draft.days),
      }
    : { books: draft.books, order: draft.order, split: draft.split, days: draft.days }),
  version: draft.version,
  ...(draft.dailyPsalm ? { dailyPsalm: true } : {}),
  ...(draft.dailyProverb ? { dailyProverb: true } : {}),
  speed: draft.speed,
})

/** The choices of a plan already made, as the wizard holds them, to describe it. */
export const recipeDraft = (
  recipe: CustomPlanRecipe,
  {
    startDate,
    weekdays,
    defaultVersion,
  }: { startDate: string; weekdays?: readonly number[]; defaultVersion: string }
): CustomPlanDraft => ({
  version: recipe.version ?? defaultVersion,
  books: recipe.books,
  // A recipe keeps the books, not how they were picked.
  ownBooks: false,
  composing: recipe.passages !== undefined,
  composition:
    recipe.passages === undefined
      ? EMPTY_COMPOSITION
      : recipeComposition(
          decodePassages(getGeneratorData().words, recipe.passages),
          Boolean(recipe.ownDays)
        ),
  order: recipe.order,
  split: recipe.split,
  days: recipe.days,
  weekdays: weekdays?.length ? [...weekdays] : EVERY_DAY,
  startDate,
  dailyPsalm: Boolean(recipe.dailyPsalm),
  dailyProverb: Boolean(recipe.dailyProverb),
  speed: recipe.speed ?? 'medium',
  name: recipe.title,
})

export type PaceVerdict = 'comfortable' | 'steady' | 'demanding' | 'impossible'

export interface DraftEstimate {
  plan: GeneratedPlan
  /** Minutes of an average day, of the lightest and of the heaviest. */
  average: number
  lightest: number
  heaviest: number
  verdict: PaceVerdict
}

export const estimateDraft = (
  draft: CustomPlanDraft,
  lang: CustomPlanRecipe['lang']
): DraftEstimate | undefined => {
  if (!hasReading(draft) || !draft.weekdays.length) return undefined
  const plan = generateCustomPlan(draftRecipe(draft, lang, ''))
  if (!plan.days.length) return undefined
  const minutes = plan.days.map(day => minutesOf(day.words, draft.speed, lang))
  const heaviest = Math.max(...minutes)
  return {
    plan,
    average: minutes.reduce((sum, value) => sum + value, 0) / minutes.length,
    lightest: Math.min(...minutes),
    heaviest,
    verdict:
      heaviest > MAX_DAY_MINUTES
        ? 'impossible'
        : heaviest > DEMANDING_MINUTES
          ? 'demanding'
          : heaviest <= COMFORTABLE_MINUTES
            ? 'comfortable'
            : 'steady',
  }
}

/** The draft over another number of days: days the reader cut give way to that number. */
export const draftOverDays = (
  draft: CustomPlanDraft,
  days: number
): Pick<CustomPlanDraft, 'days' | 'composition'> => ({
  days,
  composition: draft.composing ? { ...draft.composition, spread: 'days' } : draft.composition,
})

/** The fewest reading days under three hours a day, for « Passer à N jours ». */
export const shortestPossibleDays = (draft: CustomPlanDraft, lang: CustomPlanRecipe['lang']) => {
  const recipe = draftRecipe({ ...draft, ...draftOverDays(draft, draft.days) }, lang, '')
  const limit = maxDayWords(draft.speed, lang)
  const days = minDaysUnder(recipe, getGeneratorData(), limit)
  return days !== undefined && heaviestDay(generateCustomPlan({ ...recipe, days })) <= limit
    ? days
    : undefined
}

const bookName = (book: number, t: TFunction) => {
  const name = getBook(book)?.Nom
  return name ? t(name) : String(book)
}

/** What the plan reads, in a few words: "La Bible", "Le Nouveau Testament", "Jean, Actes". */
export const booksLabel = (
  books: readonly number[],
  canon: readonly number[],
  t: TFunction
): string => {
  const preset = presetOf(books, canon)
  if (preset) return t(`customPlan.presets.${preset}.name`)
  if (books.length <= 3) return books.map(book => bookName(book, t)).join(', ')
  return t('customPlan.booksCount', { count: books.length })
}

/** What a composed plan reads: its books when they are few, else « Mes passages ». */
export const compositionLabel = ({ lines }: Composition, t: TFunction): string => {
  const books = composedBooks(lines)
  return books.length > 0 && books.length <= 3
    ? books.map(book => bookName(book, t)).join(', ')
    : t('customPlan.compose.title')
}

export const MAX_PLAN_NAME = 60

/** The plan's title: the reader's name for it, or else the title made from the choices. */
export const planTitle = (name: string, generated: string) =>
  name.trim().slice(0, MAX_PLAN_NAME).trim() || generated

export const draftTitle = (
  draft: CustomPlanDraft,
  canon: readonly number[],
  days: number,
  t: TFunction
) =>
  draft.composing
    ? t('customPlan.title', { books: compositionLabel(draft.composition, t), count: days })
    : t(draft.order === 'chronological' ? 'customPlan.titleChronological' : 'customPlan.title', {
        books: booksLabel(draft.books, canon, t),
        count: days,
      })
