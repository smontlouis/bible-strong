import type { Middleware } from '@reduxjs/toolkit'

import { noteStepAction } from '~features/journey/stepWatch'

/**
 * Notes what the reader does on this device that can raise a step of « Mon parcours » (a highlight,
 * a note, a chapter read…), so that only those rises are announced; what sync brings is not noted.
 */
export const journeyStepsMiddleware: Middleware = () => next => action => {
  noteStepAction(action as { type: string; payload?: unknown })
  return next(action)
}
