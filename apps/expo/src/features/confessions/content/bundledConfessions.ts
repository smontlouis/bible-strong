import type { ConfessionsContent } from '../types'

/** Whether this build carries the section's texts outside development. */
export const CONFESSIONS_BUNDLED = true

/**
 * The French text, which every phone build carries (100 KB compressed) so that the accounts of
 * `confessionsAccess.ts` can read the section in the published app. The six translations stay in
 * development builds until they are reviewed.
 */
export const loadBundledConfessions = (): ConfessionsContent | null =>
  require('./confessions.fr.json') as ConfessionsContent
