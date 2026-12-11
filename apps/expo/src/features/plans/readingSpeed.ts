import type { CustomPlanRecipe } from '~common/types'

/** Reading speeds, in words per minute: medium is the one every plan is counted at by default. */
export const READING_SPEEDS = { slow: 150, medium: 200, fast: 250 } as const
export type ReadingSpeed = keyof typeof READING_SPEEDS

/** A plan the reader made is counted at the speed chosen for it; any other at the medium one. */
export const planWordsPerMinute = (custom?: CustomPlanRecipe) =>
  READING_SPEEDS[custom?.speed ?? 'medium']
