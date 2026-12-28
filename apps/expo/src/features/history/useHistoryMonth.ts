import { useAtomValue } from 'jotai/react'
import { useSelector } from 'react-redux'
import { noteVersesOf } from '~features/journey/realJourney'
import { useJourneyToday } from '~features/journey/useJourneyToday'
import verseToReference from '~helpers/verseToReference'
import type { RootState } from '~redux/modules/reducer'
import { selectNotes, selectRelations, selectWordAnnotations } from '~redux/selectors/bible'
import { historyVisitsRevisionAtom } from '~state/app'
import { useDefaultBibleVersion } from '~state/useDefaultBibleVersion'
import { useIsHistoryEntryAvailable } from './HistoryEntry'
import {
  getFirstMonth,
  getMonthEntries,
  getMonthRecap,
  matchesDayFilter,
  type DayEntry,
  type HistoryDaySources,
} from './historyDays'
import type { HistoryFilter } from './historyModel'
import { getMonthVisits, getVisitDays } from './visitLog'

const NO_HIGHLIGHTS = {}
const NO_STUDIES = {}

/** The days of a month and what they hold, `chosenMonth` or the current one. */
export const useHistoryMonth = (chosenMonth: string | undefined, filter: HistoryFilter) => {
  const today = useJourneyToday()
  const month = chosenMonth ?? today.slice(0, 7)
  const revision = useAtomValue(historyVisitsRevisionAtom)
  const journal = useSelector((state: RootState) => state.activity.journal)
  const highlights = useSelector((state: RootState) => state.user.bible.highlights)
  const studies = useSelector((state: RootState) => state.user.bible.studies)
  const wordAnnotations = useSelector(selectWordAnnotations)
  const notes = useSelector(selectNotes)
  const relations = useSelector(selectRelations)
  const version = useDefaultBibleVersion()
  const isAvailable = useIsHistoryEntryAvailable()

  const sources: HistoryDaySources = {
    journal,
    highlights: highlights ?? NO_HIGHLIGHTS,
    wordAnnotations,
    notes,
    noteReference: id => {
      const verseKey = noteVersesOf(relations).get(id)
      return verseKey && verseToReference([verseKey])
    },
    studies: studies ?? NO_STUDIES,
    version,
  }
  const visitDays = getVisitDays(revision)
  const all = getMonthEntries(month, getMonthVisits(month, revision), sources)
  const days: Record<string, DayEntry[]> = {}
  Object.entries(all).forEach(([date, entries]) => {
    const kept = entries.filter(
      entry =>
        (entry.kind !== 'visit' || isAvailable(entry.item)) && matchesDayFilter(entry, filter)
    )
    if (kept.length) days[date] = kept
  })
  return {
    today,
    month,
    firstMonth: getFirstMonth(today.slice(0, 7), visitDays, sources),
    days,
    /** Whether the log holds a visit, in any month: it outlasts the History's bounded list. */
    hasVisits: visitDays.length > 0,
    /** Every entry of the month, whatever the filter: what the filter can offer. */
    unfiltered: Object.values(all).flat(),
    recap: getMonthRecap(days),
  }
}
