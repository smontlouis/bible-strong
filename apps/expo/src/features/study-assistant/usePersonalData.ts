import { useState } from 'react'
import { useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'
import { useStore } from 'react-redux'
import { useConfirmDialog } from '~common/ConfirmDialog/useConfirmDialog'
import { premiumStatusAtom } from '~features/premium/premiumStatus'
import { buildUserItems } from '~features/userItems/userItems'
import { usePersonalContextOffered } from '~helpers/assistantPersonalContext'
import type { RootState } from '~redux/modules/reducer'
import { usePersonalDataConsent } from './aiConsent'
import type { ReadingContext } from './conversations'
import { buildPersonalContext, personalPassageOf } from './personalContext'

/** Whether every collection of the account has come from the server at least once. */
const syncComplete = (sync: RootState['user']['sync'] | undefined) =>
  !!sync && Object.values(sync.loaded ?? {}).every(Boolean)

/**
 * Whether Strobi reads the reader's own notes, highlights, studies and links with a question
 * (2026-12-12): offered once the service reads them (Remote Config), to an account with Premium,
 * after its separate agreement, and only while the reader leaves it on. The service checks
 * Premium again; this only decides what the app offers and sends.
 */
export function usePersonalData(account: string | null | undefined, signedIn: boolean) {
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  const store = useStore<RootState>()
  const offered = usePersonalContextOffered()
  const premium = useAtomValue(premiumStatusAtom)
  const available = offered && signedIn && premium.kind === 'active'
  const consent = usePersonalDataConsent(available ? account : null)
  // On by default once agreed; off for the questions that follow until turned on again.
  const [off, setOff] = useState(false)
  const granted = consent.status === 'granted'
  const on = available && granted && !off
  /** Shows the whole text of the agreement first; resolves to whether the reader agreed. */
  const grant = async () => {
    const agreed = await confirm({
      title: t('assistant.personal.consentTitle'),
      message: t('assistant.personal.consentDetail'),
      cancelLabel: t('Annuler'),
      confirmLabel: t('assistant.consent.accept'),
    })
    if (!agreed) return false
    setOff(false)
    await consent.accept().catch(() => {})
    return true
  }
  const withdraw = async () => {
    const confirmed = await confirm({
      title: t('assistant.consent.withdrawTitle'),
      message: t('assistant.personal.withdrawDetail'),
      cancelLabel: t('Non'),
      confirmLabel: t('assistant.consent.withdraw'),
      destructive: true,
    })
    if (confirmed) await consent.withdraw().catch(() => {})
  }
  return {
    /** Whether the offer shows at all. */
    available,
    consent,
    on,
    setOn: (value: boolean) => setOff(!value),
    grant,
    withdraw,
    /** The composer's button: asks for the agreement the first time, then turns it on or off. */
    toggle: () => {
      if (consent.status === 'loading') return
      if (!granted) void grant()
      else setOff(on)
    },
    /** The block for one question and what its `pN` name, read from the store when it is asked. */
    contextFor: (question: string, context: ReadingContext | null) => {
      if (!on) return undefined
      const state = store.getState()
      const built = buildPersonalContext({
        items: buildUserItems(state.user.bible),
        passage: personalPassageOf(context),
        question,
        syncComplete: syncComplete(state.user.sync),
      })
      return built ? { text: built.text, refs: built.refs } : undefined
    },
  }
}

export type PersonalData = ReturnType<typeof usePersonalData>
