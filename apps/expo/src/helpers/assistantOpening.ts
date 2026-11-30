import { useAtomValue } from 'jotai/react'
import { atom, getDefaultStore } from 'jotai/vanilla'

/**
 * Who sees the study assistant and Premium, which open together. They are open to everyone since
 * 2026-11-30; two Firebase Remote Config keys stay as an emergency switch that needs no build:
 * - `assistant_open`: `false` hides them again;
 * - `beta_uids`: comma-separated Firebase uids that still see them while it is closed.
 * It only shows or hides them; the services authorize on their own.
 */
export const ASSISTANT_OPEN_KEY = 'assistant_open'
export const BETA_UIDS_KEY = 'beta_uids'

export type AssistantOpening = { open: boolean; betaUids: ReadonlySet<string> }

/** What holds until Remote Config answers, and on a device it never reaches: open. */
export const defaultOpening: AssistantOpening = { open: true, betaUids: new Set() }

export const remoteConfigDefaults = { [ASSISTANT_OPEN_KEY]: true, [BETA_UIDS_KEY]: '' }

/** A change in the console reaches a running app at once; a start asks again after an hour. */
export const REMOTE_CONFIG_FETCH_INTERVAL_MS = 60 * 60 * 1000

export const parseBetaUids = (value?: string) =>
  new Set(
    String(value || '')
      .split(',')
      .map(uid => uid.trim())
      .filter(uid => /^[A-Za-z0-9]{20,128}$/.test(uid))
  )

export const hasOpeningAccess = (opening: AssistantOpening, uid?: string | null) =>
  Boolean(uid && (opening.open || opening.betaUids.has(uid)))

export const assistantOpeningAtom = atom<AssistantOpening>(defaultOpening)

export const publishAssistantOpening = (values: { open: boolean; betaUids?: string }) =>
  getDefaultStore().set(assistantOpeningAtom, {
    open: values.open,
    betaUids: parseBetaUids(values.betaUids),
  })

export const useAssistantOpening = () => useAtomValue(assistantOpeningAtom)
