import { useAtomValue } from 'jotai/react'
import { atom, getDefaultStore } from 'jotai/vanilla'

import { parseBetaUids } from '~helpers/assistantOpening'
import useLogin from '~helpers/useLogin'

/**
 * Who sees « Mon parcours » (ADR-0128): closed until it is opened from the console, with no build.
 * Two Firebase Remote Config keys:
 * - `journey_open`: `true` shows it to every reader;
 * - `journey_beta_uids`: comma-separated Firebase uids that see it while it is closed.
 * The reading journal records in every case; only the screens and their entries wait for this.
 */
export const JOURNEY_OPEN_KEY = 'journey_open'
export const JOURNEY_BETA_UIDS_KEY = 'journey_beta_uids'

export const journeyRemoteConfigDefaults = {
  [JOURNEY_OPEN_KEY]: false,
  [JOURNEY_BETA_UIDS_KEY]: '',
}

export type JourneyOpening = { open: boolean; betaUids: ReadonlySet<string> }

/** What holds until Remote Config answers, and on a device it never reaches: closed. */
export const defaultJourneyOpening: JourneyOpening = { open: false, betaUids: new Set() }

export const hasJourneyAccess = (opening: JourneyOpening, uid?: string | null) =>
  opening.open || Boolean(uid && opening.betaUids.has(uid))

export const journeyOpeningAtom = atom<JourneyOpening>(defaultJourneyOpening)

export const publishJourneyOpening = (values: { open: boolean; betaUids?: string }) =>
  getDefaultStore().set(journeyOpeningAtom, {
    open: values.open,
    betaUids: parseBetaUids(values.betaUids),
  })

/**
 * Whether Remote Config has answered this start, or failed to: until then a closed journey may
 * only be waiting for it, and a link to its pages waits instead of sending the reader home.
 */
export const journeyOpeningSettledAtom = atom(false)

export const settleJourneyOpening = () => getDefaultStore().set(journeyOpeningSettledAtom, true)

/** Whether this reader sees « Mon parcours » on the real journal. */
export const useJourneyOpen = () => {
  const { isLogged, user } = useLogin()
  return hasJourneyAccess(useAtomValue(journeyOpeningAtom), isLogged ? user.id : null)
}
