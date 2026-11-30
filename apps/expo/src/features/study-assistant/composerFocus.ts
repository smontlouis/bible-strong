import { atom, getDefaultStore } from 'jotai'

/**
 * A request to put the cursor in the composer: an answer the reader must write themselves, such
 * as « Mon passage » under an experience's opening. Each request is a new number.
 */
export const composerFocusAtom = atom(0)

export const requestComposerFocus = () =>
  getDefaultStore().set(composerFocusAtom, value => value + 1)
