/**
 * A plan the reader builds (« Créer mon plan »). Its recipe travels with the reader's progress
 * (`OngoingPlan.custom`), which is synced; its days are rebuilt from the recipe on each device,
 * with the generator version the recipe names.
 */
import type { CustomPlanRecipe, EntitySlice, Plan, ReadingSlice } from '~common/types'
import { READING_SPEEDS, type ReadingSpeed } from '../readingSpeed'
import rawData from './customPlanData.json'
import {
  generatePlan,
  type GeneratedDay,
  type GeneratedPlan,
  type GeneratorData,
  type GeneratorRecipe,
  type Passage,
} from './generator'

export { READING_SPEEDS, type ReadingSpeed }

/**
 * Bumped whenever the same recipe would give other days: the word table, the order, the cuts.
 * 2: another chronological order, and the reader's own passages.
 */
export const CUSTOM_PLAN_GENERATOR = 2

export type { CustomPlanRecipe }

/** The table counts French words (Segond 1910); the same verses run about 9 % longer in English. */
const LANGUAGE_WORD_FACTOR: Record<CustomPlanRecipe['lang'], number> = { fr: 1, en: 1.09 }

export const minutesOf = (words: number, speed: ReadingSpeed, lang: CustomPlanRecipe['lang']) =>
  (words * LANGUAGE_WORD_FACTOR[lang]) / READING_SPEEDS[speed]

/** Above an hour on its heaviest day a plan is demanding; above three hours it is not created. */
export const DEMANDING_MINUTES = 60
export const MAX_DAY_MINUTES = 180
export const COMFORTABLE_MINUTES = 30

/** The words of a day that `MAX_DAY_MINUTES` allows at this speed. */
export const maxDayWords = (speed: ReadingSpeed, lang: CustomPlanRecipe['lang']) =>
  (MAX_DAY_MINUTES * READING_SPEEDS[speed]) / LANGUAGE_WORD_FACTOR[lang]

let decoded: GeneratorData | undefined

/** The word table, decoded on first use: only the creation screen and a rebuild need it. */
export const getGeneratorData = (): GeneratorData => {
  if (decoded) return decoded
  const source = rawData as { words: Record<string, string>; sections: Record<string, string> }
  const words: Record<number, number[][]> = {}
  for (const [book, chapters] of Object.entries(source.words))
    words[Number(book)] = chapters.split(';').map(verses => verses.split(',').map(Number))
  const sections: Record<number, Set<string>> = {}
  for (const [book, starts] of Object.entries(source.sections))
    sections[Number(book)] = new Set(starts.split(' '))
  decoded = { words, sections }
  return decoded
}

/** The books the table holds: the 66, and the deuterocanonical books 67 to 73. */
export const hasWordCounts = (book: number) => Boolean(getGeneratorData().words[book])

export const generateCustomPlan = (recipe: GeneratorRecipe): GeneratedPlan =>
  generatePlan(recipe, getGeneratorData())

/**
 * A day's passages as plan elements: whole chapters of one book in a row become one `Chapter`
 * element ("1|1-3"), a part of a chapter a `Verse` element ("19|119:1-22").
 */
export const passagesToSlices = (passages: readonly Passage[]): EntitySlice[] => {
  const slices: EntitySlice[] = []
  let chapters: { book: number; first: number; last: number } | undefined
  const flush = () => {
    if (!chapters) return
    const { book, first, last } = chapters
    slices.push({
      id: String(slices.length + 1),
      type: 'Chapter',
      chapters: first === last ? `${book}|${first}` : `${book}|${first}-${last}`,
    })
    chapters = undefined
  }
  for (const passage of passages) {
    const verses = getGeneratorData().words[passage.book]?.[passage.chapter - 1]?.length ?? 0
    const whole = passage.from === 1 && passage.to >= verses
    if (whole && chapters?.book === passage.book && chapters.last === passage.chapter - 1) {
      chapters.last = passage.chapter
      continue
    }
    flush()
    if (whole) {
      chapters = { book: passage.book, first: passage.chapter, last: passage.chapter }
      continue
    }
    const range = passage.from === passage.to ? `${passage.from}` : `${passage.from}-${passage.to}`
    slices.push({
      id: String(slices.length + 1),
      type: 'Verse',
      verses: `${passage.book}|${passage.chapter}:${range}`,
    })
  }
  flush()
  return slices
}

export const dayToReadingSlice = (day: GeneratedDay, index: number): ReadingSlice => ({
  id: `d${index + 1}`,
  slices: passagesToSlices([...day.passages, ...day.extras]),
})

/** The plan the screens read, from a recipe. */
export const buildCustomPlan = (id: string, recipe: CustomPlanRecipe): Plan => {
  const { days } = generateCustomPlan(recipe)
  return {
    id,
    kind: 'reading-plan',
    type: 'reading-plan',
    title: recipe.title,
    lang: recipe.lang,
    duration: days.length,
    custom: recipe,
    builtWith: CUSTOM_PLAN_GENERATOR,
    author: {
      id: '',
      displayName: recipe.lang === 'fr' ? 'Plan personnel' : 'Personal plan',
      photoUrl: '',
    },
    sections: [
      {
        id: 'days',
        title: '',
        subTitle: '',
        readingSlices: days.map(dayToReadingSlice),
      },
    ],
  }
}
