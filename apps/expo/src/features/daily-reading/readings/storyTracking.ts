import { useEffect, useRef } from 'react'
import { useDispatch } from 'react-redux'
import { getJournalDate } from '~features/reading-journal/journalModel'
import { recordActivity } from '~redux/modules/activity'
import { trackAnalyticsEvent } from '~helpers/analytics'
import type { AnalyticsEvents } from '~helpers/analyticsCore'

type Closed = AnalyticsEvents['meditation_closed']

/**
 * One reading of the stories, from its opening to its closing: how far the reader went, so that
 * the card where they stop shows. Pure, for the tests; `useStoryVisit` holds one per screen.
 */
export const createStoryVisit = ({
  kind,
  now,
  track,
}: {
  kind: string
  now: () => number
  track: (parameters: Closed) => void
}) => {
  const openedAt = now()
  let seen = 0
  let total = 0
  let prayed = false
  let deeper = false
  let closed = false
  return {
    seen: (index: number, count: number) => {
      seen = Math.max(seen, index + 1)
      total = count
    },
    prayed: () => (prayed = true),
    deeper: () => (deeper = true),
    close: () => {
      if (closed || !total) return
      closed = true
      track({
        format: 'story',
        kind,
        seen,
        total,
        completed: seen >= total,
        prayed,
        deeper,
        seconds: Math.round((now() - openedAt) / 1000),
      })
    },
  }
}

export const useStoryVisit = (kind: string, index: number, count: number) => {
  const visit = useRef<ReturnType<typeof createStoryVisit> | null>(null)
  if (!visit.current) {
    visit.current = createStoryVisit({
      kind,
      now: Date.now,
      track: parameters => void trackAnalyticsEvent('meditation_closed', parameters),
    })
  }
  useEffect(() => {
    void trackAnalyticsEvent('meditation_opened', { format: 'story', kind })
    return () => visit.current?.close()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const dispatch = useDispatch()
  useEffect(() => {
    visit.current?.seen(index, count)
    // The last story seen completes the day's meditation in the reading journal (ADR-0128).
    if (count > 0 && index + 1 >= count) {
      dispatch(recordActivity({ date: getJournalDate(new Date()), kind: 'meditation' }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, count])
  return visit.current
}
