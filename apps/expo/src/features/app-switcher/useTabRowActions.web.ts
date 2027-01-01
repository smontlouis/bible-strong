import { useAtomValue, useSetAtom, useStore } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import type { MenuAction } from '~common/ui/MenuView'
import { findTabTable, hasFloatRoom, separateTable } from '~state/tabTables'
import {
  activeGroupIdAtom,
  activeTabIdAtom,
  addNewTabBesideAtom,
  readerWidthAtom,
  selectTabAtom,
  tabGroupsAtom,
} from '~state/tabs'
import { updateTabGroupTabs } from '~state/tabWorkspace'
import { useUndoTabs } from './utils/useUndoTabs'

const PREFIX = 'tab-row-'

/** What the « … » of the sidebar offers for Tabs laid side by side, all at once. */
export const useTabRowActions = (tabIds: string[]) => {
  const { t } = useTranslation()
  const store = useStore()
  const groups = useAtomValue(tabGroupsAtom)
  const readerWidth = useAtomValue(readerWidthAtom)
  const addBeside = useSetAtom(addNewTabBesideAtom)
  const undo = useUndoTabs()
  const group = groups.find(candidate => candidate.tabs.some(tab => tab.id === tabIds[0]))
  const table = group && findTabTable(group, tabIds[0])
  if (!group || !table) return { actions: [], run: () => false }

  const actions: MenuAction[] = [
    ...(!readerWidth || hasFloatRoom(readerWidth)
      ? [{ id: `${PREFIX}new`, title: t('tabs.newBeside'), image: 'plus' as const }]
      : []),
    { id: `${PREFIX}separate`, title: t('tabs.separateAll'), image: 'minus.square' },
    {
      id: `${PREFIX}close`,
      title: t('tabs.closeSet', { count: tabIds.length }),
      image: 'xmark',
    },
  ]

  const run = (id: string | undefined) => {
    switch (id) {
      case `${PREFIX}new`: {
        store.set(activeGroupIdAtom, group.id)
        if (!tabIds.includes(store.get(activeTabIdAtom))) store.set(selectTabAtom, tabIds[0])
        addBeside()
        return true
      }
      case `${PREFIX}separate`:
        store.set(tabGroupsAtom, all =>
          all.map(item =>
            item.id === group.id
              ? { ...separateTable(item, table.id), updatedAt: Date.now() }
              : item
          )
        )
        undo(t('tabs.separated'), group, tabIds)
        return true
      case `${PREFIX}close`: {
        const activeTabId = group.tabs[group.activeTabIndex]?.id
        const kept = group.tabs.filter(tab => !tabIds.includes(tab.id) || !tab.isRemovable)
        store.set(tabGroupsAtom, all =>
          updateTabGroupTabs(all, group.id, kept).map(item => {
            const index = item.tabs.findIndex(tab => tab.id === activeTabId)
            return item.id === group.id && index >= 0 ? { ...item, activeTabIndex: index } : item
          })
        )
        undo(t('tabs.closedSet', { count: tabIds.length }), group, tabIds)
        return true
      }
      default:
        return false
    }
  }
  return { actions, run }
}
