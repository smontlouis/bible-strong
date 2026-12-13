import { atom } from 'jotai/vanilla'
import type { ConfessionsContent } from './types'

/**
 * The one place that reads the section's content. While the content is written and reviewed, it is
 * a file of the repository, read in development builds only: production bundles leave it out. Once
 * it is settled, this module will read the copy the app keeps of a file on the media host, as the
 * daily readings do (ADR-0118), and the screens will not change.
 */
const content: ConfessionsContent | null = __DEV__
  ? (require('./content/confessions.fr.json') as ConfessionsContent)
  : null

export const useConfessions = (): ConfessionsContent | null => content

/**
 * The tradition the reader looks from (« Voir depuis »): a filter of this visit, kept nowhere.
 */
export const confessionsViewpointAtom = atom<string | null>(null)
