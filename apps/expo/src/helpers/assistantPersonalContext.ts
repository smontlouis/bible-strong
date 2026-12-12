import { useAtomValue } from 'jotai/react'
import { atom, getDefaultStore } from 'jotai/vanilla'

/**
 * Whether the app offers Strobi the reader's own notes (2026-12-12). A Firebase Remote Config key,
 * `assistant_personal_context`, off until the assistant service that reads them is deployed: an
 * older service refuses the capability, so the app must not declare it before. It only shows the
 * offer; the service still reads the notes for Premium alone.
 */
export const PERSONAL_CONTEXT_KEY = 'assistant_personal_context'

export const PERSONAL_CONTEXT_DEFAULT = false

const personalContextOfferedAtom = atom(PERSONAL_CONTEXT_DEFAULT)

export const publishPersonalContextOffered = (offered: boolean) =>
  getDefaultStore().set(personalContextOfferedAtom, offered)

export const usePersonalContextOffered = () => useAtomValue(personalContextOfferedAtom)
