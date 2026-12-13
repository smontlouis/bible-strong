import { useEffect } from 'react'
import { useSelector, useStore } from 'react-redux'

import { getJournalYear } from '~features/reading-journal/journalModel'
import { storage } from '~helpers/storage'
import { recordFirstDate } from '~redux/modules/activity'
import type { RootState } from '~redux/modules/reducer'

import { realJourneyOf } from './realCelebrations'
import { newlyReachedSteps } from './realSteps'
import { announceSteps } from './stepAnnouncements'
import { levelsOf, stepsToAnnounce, takeStepActions, type StepLevels } from './stepWatch'
import { journeyDate } from './streak'
import { useJourneyPrototypeEnabled, useJourneyReadsRealData } from './useJourney'

/** The study settles this long before its levels are counted again. */
const SETTLE_MS = 1000

/** The levels last seen on this device for a reader: their account, or « guest » signed out. */
const referenceKey = (uid: string) => `journey.stepLevels.${uid || 'guest'}`

const readReference = (uid: string): StepLevels | undefined => {
  const raw = storage.getString(referenceKey(uid))
  if (!raw) return undefined
  try {
    return JSON.parse(raw) as StepLevels
  } catch {
    return undefined
  }
}

/** Counts the levels again, keeps the new ones in the journal, and announces what was done here. */
const checkSteps = (state: RootState) => {
  const today = journeyDate()
  const docs = Object.values(state.activity.journal)
  const journey = realJourneyOf(state, today)
  const year = getJournalYear(today)
  // A level reached is kept in this year's journal, so deleting what reached it never takes it back.
  const kept = newlyReachedSteps(journey.families, docs).map(({ key, date }) =>
    recordFirstDate({ field: 'steps', key, date, year })
  )
  const uid = state.user.id ?? ''
  const { announce, next } = stepsToAnnounce({
    reference: readReference(uid),
    current: levelsOf(journey.families),
    ...takeStepActions(),
  })
  storage.set(referenceKey(uid), JSON.stringify(next))
  announceSteps(announce)
  return kept
}

/**
 * Watches the reader's study for a step of « Mon parcours » reached on this device, and announces
 * it. Mounted once at the root, for a reader who sees the journey on their own data and has not
 * paused the journal.
 */
export default function JourneyStepWatcher() {
  const store = useStore<RootState>()
  const shown = useJourneyPrototypeEnabled()
  const real = useJourneyReadsRealData()
  const paused = useSelector((state: RootState) => !!state.activity.paused)
  const enabled = shown && real && !paused
  const uid = useSelector((state: RootState) => state.user.id)
  const journal = useSelector((state: RootState) => state.activity.journal)
  const highlights = useSelector((state: RootState) => state.user.bible.highlights)
  const notes = useSelector((state: RootState) => state.user.bible.notes)
  const studies = useSelector((state: RootState) => state.user.bible.studies)
  const cards = useSelector((state: RootState) => state.cards.collected)

  useEffect(() => {
    if (!enabled) {
      // What was done while the journey was off is not announced later.
      takeStepActions()
      return
    }
    const timer = setTimeout(() => {
      checkSteps(store.getState()).forEach(action => store.dispatch(action))
    }, SETTLE_MS)
    return () => clearTimeout(timer)
  }, [enabled, uid, journal, highlights, notes, studies, cards, store])

  return null
}
