import { readingJournalMiddleware } from '../readingJournalMiddleware'
import type { RootState } from '../modules/reducer'

jest.mock('../modules/activity', () => ({
  recordActivity: (payload: unknown) => ({ type: 'activity/recordActivity', payload }),
}))
jest.mock('../modules/plan', () => ({
  markAsRead: { match: (action: { type: string }) => action.type === 'reading' },
  markEntitySliceAsRead: { match: (action: { type: string }) => action.type === 'element' },
}))

const state = (completed: boolean, planCompleted = false) =>
  ({
    plan: {
      ongoingPlans: [
        {
          id: 'plan',
          status: planCompleted ? 'Completed' : 'Progress',
          readingSlices: { reading: completed ? 'Completed' : 'Next' },
        },
      ],
    },
  }) as unknown as RootState

const run = (before: RootState, after: RootState, action: unknown) => {
  let current = before
  const dispatch = jest.fn()
  const next = <T>(value: T): T => {
    current = after
    return value
  }
  readingJournalMiddleware({ getState: () => current, dispatch })(next)(action)
  return dispatch
}

const reading = { type: 'reading', payload: { planId: 'plan', readingSliceId: 'reading' } }

describe('readingJournalMiddleware', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date(2026, 11, 12, 9))
  })
  afterEach(() => jest.useRealTimers())

  it('marks today when a plan day is completed, not when it is unmarked', () => {
    expect(run(state(false), state(true), reading)).toHaveBeenCalledWith({
      type: 'activity/recordActivity',
      payload: { date: '2026-12-12', kind: 'plan' },
    })
    expect(run(state(true), state(false), reading)).not.toHaveBeenCalled()
  })

  it('dates the plan whose last day was completed', () => {
    expect(run(state(false), state(true, true), reading)).toHaveBeenCalledWith({
      type: 'activity/recordActivity',
      payload: { date: '2026-12-12', kind: 'plan', completedPlanId: 'plan' },
    })
  })

  it('waits for the last element of a day', () => {
    const element = { ...reading, type: 'element' }
    expect(run(state(false), state(false), element)).not.toHaveBeenCalled()
    expect(run(state(false), state(true), element)).toHaveBeenCalledTimes(1)
  })
})
