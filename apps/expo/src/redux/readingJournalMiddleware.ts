import type { Middleware } from '@reduxjs/toolkit'
import { getJournalDate } from '~features/reading-journal/journalModel'
import { recordActivity } from './modules/activity'
import { markAsRead, markEntitySliceAsRead } from './modules/plan'
import type { RootState } from './modules/reducer'

/**
 * Plan days in the reading journal (ADR-0128): a day of a plan completed marks today `plan`, and the
 * plan whose last day it was keeps today as its completion date. The plan's own progress is
 * unchanged; unmarking a day takes nothing back from the journal.
 */
export const readingJournalMiddleware: Middleware<object, RootState> = store => next => action => {
  const before = store.getState()
  const result = next(action)
  if (markAsRead.match(action) || markEntitySliceAsRead.match(action)) {
    const { planId, readingSliceId } = action.payload
    const previous = before.plan.ongoingPlans.find(plan => plan.id === planId)
    const current = store.getState().plan.ongoingPlans.find(plan => plan.id === planId)
    if (
      previous?.readingSlices[readingSliceId] !== 'Completed' &&
      current?.readingSlices[readingSliceId] === 'Completed'
    ) {
      const isPlanCompleted = previous?.status !== 'Completed' && current.status === 'Completed'
      store.dispatch(
        recordActivity({
          date: getJournalDate(new Date()),
          kind: 'plan',
          ...(isPlanCompleted ? { completedPlanId: planId } : {}),
        })
      )
    }
  }
  return result
}
