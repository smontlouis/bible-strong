import { STEP_THRESHOLDS, type StepFamilyId } from './steps'

/**
 * The addresses of « Mon parcours »: one page per tab, `/journey/bible`, `/journey/steps`,
 * `/journey/streak`, `/journey/cards`, and one per badge, `/journey/steps/annotate`. A link to a
 * badge opens it; Back returns to the badges.
 */
export const JOURNEY_TABS = ['streak', 'bible', 'steps', 'cards'] as const

export type JourneyTab = (typeof JOURNEY_TABS)[number]

export const isJourneyTab = (value: unknown): value is JourneyTab =>
  JOURNEY_TABS.includes(value as JourneyTab)

export const isStepFamilyId = (value: unknown): value is StepFamilyId =>
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(STEP_THRESHOLDS, value)

export const journeyTabPath = (tab: JourneyTab = 'bible') => `/journey/${tab}` as const

/** « J'ai lu ailleurs », pushed over « Lecture ». */
export const JOURNEY_ELSEWHERE_PATH = '/journey/elsewhere' as const

export const journeyStepPath = (family: StepFamilyId) => `/journey/steps/${family}` as const
