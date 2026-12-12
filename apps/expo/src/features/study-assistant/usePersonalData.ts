import { useAtom, useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'
import { useStore } from 'react-redux'
import { useConfirmDialog } from '~common/ConfirmDialog/useConfirmDialog'
import { premiumStatusAtom } from '~features/premium/premiumStatus'
import { buildUserItems } from '~features/userItems/userItems'
import { usePersonalContextOffered } from '~helpers/assistantPersonalContext'
import atomWithAsyncStorage from '~helpers/atomWithAsyncStorage'
import type { RootState } from '~redux/modules/reducer'
import { usePersonalDataConsent } from './aiConsent'
import type { ReadingContext } from './conversations'
import { buildPersonalContext, personalPassageOf } from './personalContext'

/** Whether every collection of the account has come from the server at least once. */
const syncComplete = (sync: RootState['user']['sync'] | undefined) =>
  !!sync && Object.values(sync.loaded ?? {}).every(Boolean)

/** The reader set the offer aside on this device: Strobi's settings still grant it. */
const personalOfferDismissedAtom = atomWithAsyncStorage<boolean>(
  'assistant.personal.offerDismissed',
  false
)

/**
 * Whether Strobi reads the reader's own notes, highlights, studies and links with a question
 * (2026-12-12): offered once the service reads them (Remote Config), to an account with Premium.
 * Once the reader agrees, once, in Strobi's settings or on the card Strobi shows a single time,
 * it goes with every question, with no switch in the composer (Stéphane, 2026-12-12); the model
 * uses an item only when it helps. The service checks Premium again; this only decides what the
 * app offers and sends.
 */
export function usePersonalData(account: string | null | undefined, signedIn: boolean) {
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  const store = useStore<RootState>()
  const offered = usePersonalContextOffered()
  const premium = useAtomValue(premiumStatusAtom)
  const [dismissed, setDismissed] = useAtom(personalOfferDismissedAtom)
  const available = offered && signedIn && premium.kind === 'active'
  const consent = usePersonalDataConsent(available ? account : null)
  const on = available && consent.status === 'granted'
  /** From the settings: shows the whole text of the agreement first. */
  const grant = async () => {
    const agreed = await confirm({
      title: t('assistant.personal.consentTitle'),
      message: t('assistant.personal.consentDetail'),
      cancelLabel: t('Annuler'),
      confirmLabel: t('assistant.consent.accept'),
    })
    if (agreed) await consent.accept().catch(() => {})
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
    /** Whether the reader may turn it on at all. */
    available,
    consent,
    on,
    grant,
    withdraw,
    /** The card that asks once, in Strobi, with the whole text of the agreement. */
    offer: available && consent.status === 'missing' && !dismissed,
    acceptOffer: () => void consent.accept().catch(() => {}),
    dismissOffer: () => setDismissed(true),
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
