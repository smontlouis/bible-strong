/**
 * The « Mon parcours » prototype (development builds only): a fake reading journal per scenario,
 * the chapters opened today added to it as the reading detection would add them, and what the
 * screens read of it. Nothing here is synced or written to the reader's data.
 */
import { useAtom, useAtomValue } from 'jotai/react'
import { useMemo } from 'react'

import atomWithAsyncStorage from '~helpers/atomWithAsyncStorage'

import { chapterKey } from './activity'
import type { JourneyScenario } from './fakeJourney'
import { celebrationFor, computeJourney, type JourneyCelebration } from './journey'
import { journeyDate } from './streak'

export type { JourneyCelebration }

type PrototypeState = {
  enabled: boolean
  scenario: JourneyScenario
  /** The day `readToday` belongs to. */
  day: string
  /** Chapters opened today, in order. */
  readToday: string[]
  /** The celebration each chapter of today earned, shown at its foot. */
  celebrations: Record<string, JourneyCelebration>
}

const INITIAL: PrototypeState = {
  enabled: true,
  scenario: 'faithful',
  day: '',
  readToday: [],
  celebrations: {},
}

export const journeyPrototypeAtom = atomWithAsyncStorage<PrototypeState>(
  'journeyPrototype',
  INITIAL
)

const todayOf = (state: PrototypeState, today: string) =>
  state.day === today ? state : { ...state, day: today, readToday: [], celebrations: {} }

export const useJourneyPrototypeEnabled = () => {
  const state = useAtomValue(journeyPrototypeAtom)
  return __DEV__ && state.enabled
}

/**
 * What the reader needs of the journey: whether it runs, the celebrations of today's chapters,
 * and the way to count a chapter read. The journey itself is computed only when a chapter counts.
 */
export const useJourneyReading = () => {
  const [stored, setState] = useAtom(journeyPrototypeAtom)
  const enabled = __DEV__ && stored.enabled
  const today = journeyDate()
  const state = todayOf(stored, today)

  /** Counts a chapter as read today, once, and keeps what it earned for its foot. */
  const readChapter = (book: number, chapter: number) => {
    const key = chapterKey(book, chapter)
    if (!enabled || state.readToday.includes(key)) return
    const before = computeJourney(state.scenario, today, state.readToday)
    const after = computeJourney(state.scenario, today, [...state.readToday, key])
    const celebration = celebrationFor(before, after)
    setState({
      ...state,
      readToday: [...state.readToday, key],
      celebrations: celebration
        ? { ...state.celebrations, [key]: celebration }
        : state.celebrations,
    })
  }

  return { enabled, celebrations: state.celebrations, readChapter }
}

export const useJourney = () => {
  const [stored, setState] = useAtom(journeyPrototypeAtom)
  const today = journeyDate()
  const state = todayOf(stored, today)
  // Computed again only when the scenario, the day or today's chapters change, not on every render.
  const readKey = state.readToday.join(',')
  const journey = useMemo(
    () => computeJourney(state.scenario, today, readKey ? readKey.split(',') : []),
    [state.scenario, today, readKey]
  )

  return {
    enabled: __DEV__ && state.enabled,
    journey,
    setScenario: (scenario: JourneyScenario) =>
      setState({ ...state, scenario, readToday: [], celebrations: {} }),
    setEnabled: (enabled: boolean) => setState({ ...state, enabled }),
  }
}

/** The switch of the prototype, in the Dev section of « Plus ». */
export const useJourneyPrototypeSwitch = () => {
  const [stored, setState] = useAtom(journeyPrototypeAtom)
  return [stored.enabled, (enabled: boolean) => setState({ ...stored, enabled })] as const
}
