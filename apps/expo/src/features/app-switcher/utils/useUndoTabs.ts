import { useStore } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import { toast } from '~helpers/toast'
import { restoreTabsAtom, sideBySideTabsAtom, type TabGroup } from '~state/tabs'
import { rememberTabScroll } from './rememberTabScroll'

/** Says that Tabs were closed or left the screen, and brings them back as they were in `before`. */
export const useUndoTabs = () => {
  const { t } = useTranslation()
  const store = useStore()
  return (message: string, before: TabGroup, tabIds: string[]) => {
    if (!store.get(sideBySideTabsAtom)) return
    const goBackDown = rememberTabScroll(tabIds)
    toast(message, {
      action: {
        label: t('Annuler'),
        onClick: () => {
          store.set(restoreTabsAtom, { before, tabIds })
          goBackDown()
          toast.dismiss()
        },
      },
    })
  }
}
