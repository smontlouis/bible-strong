import { useAtomValue, useSetAtom } from 'jotai/react'
import { useEffect } from 'react'

import { setAnalyticsPerson } from '~helpers/analytics'

import { useAssistantOpening } from '~helpers/assistantOpening'
import useLogin from '~helpers/useLogin'
import { getLanguage } from '~i18n'

import { heldPremiumAtom } from './heldPremium'
import { premiumStatusAtom } from './premiumStatus'
import { premiumVisible } from './premiumVisibility'
import {
  releasePurchasesIdentity,
  setPremiumListener,
  sharePurchasesLanguage,
  syncPurchasesIdentity,
} from './purchasesClient'

/**
 * Keeps RevenueCat's customer on the signed-in account and `premiumStatusAtom` current
 * (ADR-0110). Mounted once, with the other start-up hooks.
 */
export const usePremiumIdentity = () => {
  const { isLogged, user } = useLogin()
  const setStatus = useSetAtom(premiumStatusAtom)
  const userId = isLogged && user.id ? user.id : null
  // Until sales open, only the beta list reaches RevenueCat (ADR-0110).
  const visible = premiumVisible(useAssistantOpening(), userId)

  useEffect(() => setPremiumListener(setStatus), [setStatus])

  const status = useAtomValue(premiumStatusAtom)
  const { kind } = status
  const setHeld = useSetAtom(heldPremiumAtom)
  useEffect(() => {
    if (status.kind === 'active' && userId) setHeld({ userId, until: status.expiresAt })
    else if (status.kind === 'none') setHeld(null)
  }, [status, userId, setHeld])
  useEffect(() => {
    if (!userId || (kind !== 'active' && kind !== 'none')) return
    // Sent at most once a day for the same value (`setAnalyticsPerson`).
    void setAnalyticsPerson({ premium: kind === 'active' })
  }, [userId, kind])

  useEffect(() => {
    let cancelled = false
    if (!visible) {
      setStatus({ kind: 'none' })
      void releasePurchasesIdentity().catch(error =>
        console.warn('[Premium] RevenueCat did not sign out', error)
      )
      return
    }
    syncPurchasesIdentity(userId)
      .then(status => {
        if (!cancelled) setStatus(status)
        // The language of the Premium mails (ADR-0124).
        if (userId) {
          sharePurchasesLanguage(getLanguage()).catch(error =>
            console.warn('[Premium] RevenueCat did not take the language', error)
          )
        }
      })
      .catch(error => {
        console.warn('[Premium] RevenueCat did not answer', error)
        if (!cancelled) setStatus(userId ? { kind: 'unknown' } : { kind: 'none' })
      })
    return () => {
      cancelled = true
    }
  }, [userId, visible, setStatus])
}
