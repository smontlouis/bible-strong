/** The journey the screens read: the journal of a scenario, and what is derived from it. */
import { deriveChapters, deriveDays, type ActivityYearDoc } from './activity'
import { fakeJournal, withTodayReading, type JourneyScenario } from './fakeJourney'
import { computeRealStepFamilies, type StepSources } from './realSteps'
import { badgeRank, computeStepFamilies, STEP_THRESHOLDS, type BadgeRank } from './steps'
import { computeStreak } from './streak'

/** Where the journey comes from: a scenario of the prototype, or the reader's own journal. */
export type JourneySource = JourneyScenario | 'real'

/** What the foot of a chapter shows once, when its reading changes the journey. */
export type JourneyCelebration =
  | { kind: 'lit'; days: number }
  | { kind: 'caught'; days: number }
  | { kind: 'reserve'; reserves: number }
  | { kind: 'step'; threshold: number; rank: BadgeRank }

const journals = new Map<string, ActivityYearDoc[]>()

const baseJournal = (scenario: JourneyScenario, today: string) => {
  const key = `${scenario}:${today}`
  let docs = journals.get(key)
  if (!docs) {
    docs = fakeJournal(scenario, today)
    journals.set(key, docs)
  }
  return docs
}

export const computeJourney = (scenario: JourneyScenario, today: string, readToday: string[]) => {
  const docs = withTodayReading(baseJournal(scenario, today), today, readToday)
  const days = deriveDays(docs)
  const chapters = deriveChapters(docs)
  const streak = computeStreak(days, today)
  const families = computeStepFamilies({
    scenario,
    chapters,
    states: streak.states,
    record: streak.record,
  })
  return { today, scenario: scenario as JourneySource, days, chapters, streak, families }
}

export type Journey = ReturnType<typeof computeJourney>

/** The reader's own journey: the years of their journal and what the app keeps of their study. */
export const computeRealJourney = (
  today: string,
  docs: ActivityYearDoc[],
  sources: StepSources
): Journey => {
  const days = deriveDays(docs)
  const chapters = deriveChapters(docs)
  const streak = computeStreak(days, today)
  const families = computeRealStepFamilies({
    docs,
    chapters,
    states: streak.states,
    record: streak.record,
    sources,
  })
  return { today, scenario: 'real', days, chapters, streak, families }
}

/**
 * What reading one more chapter today changes, worth a word at its foot. Without `steps`, a level of
 * Lire is left to the announcement at the top of the screen.
 */
export const celebrationFor = (
  before: Journey,
  after: Journey,
  { steps = true }: { steps?: boolean } = {}
): JourneyCelebration | undefined => {
  const read = (journey: Journey) => Object.keys(journey.chapters).length
  const thresholds = STEP_THRESHOLDS.read
  const index = thresholds.findIndex(value => read(before) < value && read(after) >= value)
  if (steps && index >= 0)
    return {
      kind: 'step',
      threshold: thresholds[index],
      rank: badgeRank(index),
    }
  if (before.streak.status !== 'lit' && after.streak.status === 'lit')
    return { kind: 'lit', days: after.streak.current }
  if (after.streak.catchUp.length < before.streak.catchUp.length)
    return { kind: 'caught', days: after.streak.current }
  if (after.streak.reserves > before.streak.reserves)
    return { kind: 'reserve', reserves: after.streak.reserves }
  return undefined
}

/**
 * What the reading reminder needs of the lamp (ADR-0128): whether today is already held (then
 * today's reminder is withdrawn), and whether a lamp is waiting for today's reading.
 */
export const lampForReminder = (docs: ActivityYearDoc[], today: string) => {
  const days = deriveDays(docs)
  const streak = computeStreak(days, today)
  // A lit lamp that still owes a missed day keeps its reminder: it speaks of the day to catch up.
  const catchUp = streak.catchUp.length
  return {
    held: streak.status === 'lit' && !catchUp,
    waiting: streak.status === 'waiting',
    catchUp,
  }
}
