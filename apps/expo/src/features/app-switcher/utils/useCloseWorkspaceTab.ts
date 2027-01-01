import { useStore } from 'jotai/react'
import { Platform } from 'react-native'
import { useTranslation } from 'react-i18next'
import { findTabTable, getSmallTabIds, getTableTabIds } from '~state/tabTables'
import { cachedTabIdsAtom, getGroupTabsAtomsAtom, tabGroupsAtom, type TabGroup } from '~state/tabs'
import { getSpokenTabTitle } from './spokenTabTitle'
import { useUndoTabs } from './useUndoTabs'

export function useCloseWorkspaceTab() {
  const store = useStore()
  const { t } = useTranslation()
  const undo = useUndoTabs()
  return (group: TabGroup, tabId: string) => {
    const groupAtoms = getGroupTabsAtomsAtom(group.id)
    const tabAtom = store.get(groupAtoms).find(item => store.get(item).id === tabId)
    const tab = tabAtom && store.get(tabAtom)
    if (!tabAtom || !tab?.isRemovable) return
    // Closing an earlier row must not change the selected content.
    const activeId = group.tabs[group.activeTabIndex]?.id
    // Closing one of the tabs laid side by side leaves the other on screen.
    const table = activeId === tabId ? findTabTable(group, tabId) : undefined
    const others = table ? getTableTabIds(table).filter(id => id !== tabId) : []
    const smallIds = table ? getSmallTabIds(table) : []
    const besideId = others.find(id => !smallIds.includes(id)) ?? others[0]
    const selectedId = besideId ?? activeId
    store.set(groupAtoms, { type: 'remove', atom: tabAtom })
    store.set(
      cachedTabIdsAtom,
      store.get(cachedTabIdsAtom).filter(id => id !== tabId)
    )
    const remainingGroup = store.get(tabGroupsAtom).find(item => item.id === group.id)
    const selectedIndex = remainingGroup?.tabs.findIndex(tab => tab.id === selectedId) ?? -1
    if (selectedIndex >= 0) {
      store.set(tabGroupsAtom, current =>
        current.map(item =>
          item.id === group.id ? { ...item, activeTabIndex: selectedIndex } : item
        )
      )
    }
    if (Platform.OS === 'web' && tab.type !== 'new') {
      undo(t('tabs.closed', { title: getSpokenTabTitle(tab, t) }), group, [tabId])
    }
  }
}
