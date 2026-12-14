/**
 * What a chapter read changed in the reader's own journey (the lamp lit, a day caught up, a reserve
 * of oil), said once at its foot; a level reached is announced at the top of the screen instead. Computed when the journal records the chapter, only for a reader
 * who sees « Mon parcours ».
 */
import { atom, getDefaultStore } from 'jotai/vanilla'

import type { RootState } from '~redux/modules/reducer'

import { celebrationFor, type JourneyCelebration } from './journey'
import { hasJourneyAccess, journeyOpeningAtom } from './journeyOpening'
import { realJourneyOfState } from './realJourney'
import { journeyDate } from './streak'

export const journeyCelebrationsAtom = atom<{
  day: string
  byChapter: Record<string, JourneyCelebration>
}>({ day: '', byChapter: {} })

/** Records a chapter in the journal through `record`, and keeps what it earned for its foot. */
export const withChapterCelebration = (
  getState: () => RootState,
  chapter: string,
  record: () => void
) => {
  const jotai = getDefaultStore()
  const before = getState()
  if (!hasJourneyAccess(jotai.get(journeyOpeningAtom), before.user.id || null)) {
    record()
    return
  }
  const today = journeyDate()
  const previous = realJourneyOfState(before, today)
  record()
  const after = getState()
  if (after.activity.journal === before.activity.journal) return
  // A level of Lire is announced at the top of the screen with the others (`JourneyStepWatcher`).
  const celebration = celebrationFor(previous, realJourneyOfState(after, today), { steps: false })
  if (!celebration) return
  const current = jotai.get(journeyCelebrationsAtom)
  jotai.set(journeyCelebrationsAtom, {
    day: today,
    byChapter: {
      ...(current.day === today ? current.byChapter : {}),
      [chapter]: celebration,
    },
  })
}
