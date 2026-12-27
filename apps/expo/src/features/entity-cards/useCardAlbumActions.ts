import { useTranslation } from 'react-i18next'
import { useDispatch, useSelector } from 'react-redux'

import { useConfirmDialog } from '~common/ConfirmDialog/useConfirmDialog'
import { resetCards } from '~redux/modules/cards'
import type { RootState } from '~redux/modules/reducer'
import { setSettingsCardCollection } from '~redux/modules/user/settings'

/**
 * The two actions of the album's menu, wherever the menu is: turn the cards off, or empty the
 * collection to find them all again. Both ask first.
 */
export const useCardAlbumActions = () => {
  const { t } = useTranslation()
  const dispatch = useDispatch()
  const confirm = useConfirmDialog()
  // The cards the reader found, God's held from the start left aside: what a reset takes away.
  const collectedCount = useSelector(
    (state: RootState) => Object.keys(state.cards.collected).length
  )

  /** Turns the cards off; `after` leaves the album, which has nothing to show then. */
  const turnOff = async (after: () => void) => {
    const confirmed = await confirm({
      title: t('collection.disableTitle'),
      message: t('collection.disableMessage'),
      confirmLabel: t('collection.disableConfirm'),
      cancelLabel: t('Annuler'),
    })
    if (!confirmed) return
    dispatch(setSettingsCardCollection(false))
    after()
  }

  const reset = async () => {
    const confirmed = await confirm({
      title: t('collection.resetTitle'),
      message: t('collection.resetMessage', { count: collectedCount }),
      confirmLabel: t('collection.resetConfirm'),
      cancelLabel: t('Annuler'),
      destructive: true,
    })
    if (confirmed) dispatch(resetCards())
  }

  return { turnOff, reset, collectedCount }
}
