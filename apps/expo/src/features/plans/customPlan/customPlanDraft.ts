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
import { heaviestDay, minDaysUnder, type GeneratedPlan } from './generator'

export type BookPreset = 'all' | 'new' | 'old' | 'gospels' | 'wisdom' | 'deutero'

export interface CustomPlanDraft {
  books: number[]
  order: CustomPlanRecipe['order']
  split: CustomPlanRecipe['split']
  days: number
  /** Days of the week the plan is read on, 0 Sunday to 6 Saturday. */
  weekdays: number[]
  /** The first day, a civil date. */
  startDate: string
  dailyPsalm: boolean
  dailyProverb: boolean
  parallel: boolean
  speed: ReadingSpeed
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
    case 'wisdom':
      return books.filter(book => book === 19 || book === 20)
    case 'deutero':
      return books.filter(isDeutero)
  }
}

export const presetsFor = (canon: readonly number[]): BookPreset[] => {
  const presets: BookPreset[] = ['all', 'new', 'old', 'gospels', 'wisdom']
  return choosableBooks(canon).some(isDeutero) ? [...presets, 'deutero'] : presets
}

export const presetOf = (books: readonly number[], canon: readonly number[]) =>
  presetsFor(canon).find(preset => {
    const expected = presetBooks(preset, canon)
    return expected.length === books.length && expected.every(book => books.includes(book))
  })

export const defaultDraft = (canon: readonly number[], startDate: string): CustomPlanDraft => ({
  books: presetBooks('all', canon),
  order: 'canonical',
  split: 'length',
  days: 365,
  weekdays: EVERY_DAY,
  startDate,
  dailyPsalm: false,
  dailyProverb: false,
  parallel: false,
  speed: 'medium',
})

/** Both Testaments side by side needs books of each. */
export const canReadInParallel = (books: readonly number[]) =>
  books.some(isNewTestament) && books.some(book => !isNewTestament(book))

export const draftRecipe = (
  draft: CustomPlanDraft,
  lang: CustomPlanRecipe['lang'],
  title: string
): CustomPlanRecipe => ({
  generator: CUSTOM_PLAN_GENERATOR,
  title,
  lang,
  books: draft.books,
  order: draft.order,
  split: draft.split,
  days: draft.days,
  ...(draft.parallel && canReadInParallel(draft.books) ? { parallel: true } : {}),
  ...(draft.dailyPsalm ? { dailyPsalm: true } : {}),
  ...(draft.dailyProverb ? { dailyProverb: true } : {}),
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
  if (!draft.books.length || !draft.weekdays.length) return undefined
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

/** The fewest reading days under three hours a day, for « Passer à N jours ». */
export const shortestPossibleDays = (draft: CustomPlanDraft, lang: CustomPlanRecipe['lang']) => {
  const recipe = draftRecipe(draft, lang, '')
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

export const draftTitle = (
  draft: CustomPlanDraft,
  canon: readonly number[],
  days: number,
  t: TFunction
) =>
  t(draft.order === 'chronological' ? 'customPlan.titleChronological' : 'customPlan.title', {
    books: booksLabel(draft.books, canon, t),
    count: days,
  })
