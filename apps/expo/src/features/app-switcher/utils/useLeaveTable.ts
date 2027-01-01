import { useStore } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import { activeGroupAtom, leaveTabTableAtom } from '~state/tabs'
import { getSpokenTabTitle } from './spokenTabTitle'
import { useUndoTabs } from './useUndoTabs'

/** Takes a Tab away from those beside it. It stays in the list, and can come back at once. */
export const useLeaveTable = () => {
  const { t } = useTranslation()
  const store = useStore()
  const undo = useUndoTabs()
  return (tabId: string) => {
    const group = store.get(activeGroupAtom)
    const tab = group.tabs.find(candidate => candidate.id === tabId)
    store.set(leaveTabTableAtom, tabId)
    if (tab) undo(t('tabs.leftScreen', { title: getSpokenTabTitle(tab, t) }), group, [tabId])
  }
}
