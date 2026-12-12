import { useEffect, useState } from 'react'
import {
  type AssistantConsentDocument,
  deleteAssistantConsent,
  observeAssistantConsent,
  saveAssistantConsent,
} from '~helpers/assistantConsentFirestore'

/**
 * The version of what the reader agreed to share with third-party AI providers (App Store
 * rule 5.1.2(i)). Raise it when the consent text says something new: data of another kind, a
 * new kind of recipient. The agreement is asked again then.
 */
export const AI_CONSENT_VERSION = 1

/**
 * The version of the separate agreement to let Strobi read the reader's own notes, highlights,
 * studies and links (2026-12-12). Asked on its own, never folded into the first one.
 */
export const PERSONAL_DATA_CONSENT_VERSION = 1

export type AiConsentStatus = 'loading' | 'granted' | 'missing'

/** Whether a stored agreement covers the current text. */
export function consentStatusOf(
  data: unknown,
  currentVersion = AI_CONSENT_VERSION
): Exclude<AiConsentStatus, 'loading'> {
  if (!data || typeof data !== 'object') return 'missing'
  const version = (data as { version?: unknown }).version
  return typeof version === 'number' && version >= currentVersion ? 'granted' : 'missing'
}

// The last answer per agreement and account, so that reopening the assistant does not flash the
// request.
const known = new Map<string, Exclude<AiConsentStatus, 'loading'>>()

/** An agreement of the account, kept with the account so that it holds on every device. */
function useAssistantConsent(
  account: string | null | undefined,
  document: AssistantConsentDocument,
  currentVersion: number
) {
  const key = account ? `${document}:${account}` : ''
  const [status, setStatus] = useState<AiConsentStatus>(() => (key && known.get(key)) || 'loading')
  useEffect(() => {
    if (!account) {
      setStatus('missing')
      return
    }
    setStatus(known.get(key) || 'loading')
    return observeAssistantConsent(
      account,
      data => {
        const next = consentStatusOf(data, currentVersion)
        known.set(key, next)
        setStatus(next)
      },
      // Unreadable, it is asked again: agreeing twice does no harm, sending without it would.
      () => setStatus('missing'),
      document
    )
  }, [account, key, document, currentVersion])
  const set = (next: Exclude<AiConsentStatus, 'loading'>) => {
    if (!account) return Promise.resolve()
    known.set(key, next)
    setStatus(next)
    return next === 'granted'
      ? saveAssistantConsent(account, currentVersion, Date.now(), document)
      : deleteAssistantConsent(account, document)
  }
  return {
    status,
    accept: () => set('granted'),
    withdraw: () => set('missing'),
  }
}

/**
 * The account's agreement to send its questions to third-party AI providers. Nothing reaches the
 * assistant before it.
 */
export const useAiConsent = (account: string | null | undefined) =>
  useAssistantConsent(account, 'aiConsent', AI_CONSENT_VERSION)

/** The account's separate agreement to let Strobi read its own notes and studies. */
export const usePersonalDataConsent = (account: string | null | undefined) =>
  useAssistantConsent(account, 'personalDataConsent', PERSONAL_DATA_CONSENT_VERSION)

export type AiConsent = ReturnType<typeof useAiConsent>
