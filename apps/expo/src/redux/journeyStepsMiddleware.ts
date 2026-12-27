import type { Middleware } from '@reduxjs/toolkit'

import { withLampNews } from '~features/journey/lampWatch'
import { noteStepAction } from '~features/journey/stepWatch'

import { recordActivity, recordElsewhere } from './modules/activity'
import type { RootState } from './modules/reducer'

/**
 * Notes what the reader does on this device that can raise a step of « Mon parcours » (a highlight,
 * a note, a chapter read…), so that only those rises are announced; what sync brings is not noted.
 * A thing done for the day (a chapter, here or elsewhere, the meditation, a plan day) also tells what it changed in
 * the lamp.
 */
export const journeyStepsMiddleware: Middleware = api => next => action => {
  noteStepAction(action as { type: string; payload?: unknown })
  if (recordActivity.match(action) || recordElsewhere.match(action))
    return withLampNews(api.getState as () => RootState, () => next(action))
  return next(action)
}
