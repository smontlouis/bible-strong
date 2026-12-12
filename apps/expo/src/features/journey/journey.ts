/** The journey the screens read: the journal of a scenario, and what is derived from it. */
import { deriveChapters, deriveDays, type ActivityYearDoc } from './activity'
import { fakeJournal, withTodayReading, type JourneyScenario } from './fakeJourney'
import { computeStepFamilies, STEP_THRESHOLDS } from './steps'
import { computeStreak } from './streak'

/** What the foot of a chapter shows once, when its reading changes the journey. */
export type JourneyCelebration =
  | { kind: 'lit'; days: number }
  | { kind: 'caught'; days: number }
  | { kind: 'reserve'; reserves: number }
  | { kind: 'step'; threshold: number }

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
  return { today, scenario, days, chapters, streak, families }
}

export type Journey = ReturnType<typeof computeJourney>

/** What reading one more chapter today changes, worth a word at its foot. */
export const celebrationFor = (before: Journey, after: Journey): JourneyCelebration | undefined => {
  const read = (journey: Journey) => Object.keys(journey.chapters).length
  const threshold = STEP_THRESHOLDS.read.find(value => read(before) < value && read(after) >= value)
  if (threshold) return { kind: 'step', threshold }
  if (before.streak.status !== 'lit' && after.streak.status === 'lit')
    return { kind: 'lit', days: after.streak.current }
  if (after.streak.catchUp.length < before.streak.catchUp.length)
    return { kind: 'caught', days: after.streak.current }
  if (after.streak.reserves > before.streak.reserves)
    return { kind: 'reserve', reserves: after.streak.reserves }
  return undefined
}
