import { useAtomValue, useStore } from 'jotai/react'
import { findTabTable } from '~state/tabTables'
import {
  activeGroupAtom,
  cachedTabIdsAtom,
  fillNewTabAtom,
  hasReaderColumnsAtom,
  leadTabIdAtom,
  savedParallelVersionsAtom,
  tabsAtom,
  type BibleTab,
  type TabItem,
} from '~state/tabs'
import { createTabBeside, getLastReadText } from './arrangements'

/**
 * A new Tab becomes what is chosen in it, in its place. `isBeside`: laid beside others, it opens on
 * the passage of the text it stands beside. Undefined for any other Tab, and where Tabs cannot
 * stand side by side.
 */
export const useFillNewTab = (tabId: string | undefined) => {
  const store = useStore()
  const group = useAtomValue(activeGroupAtom)
  const hasColumns = useAtomValue(hasReaderColumnsAtom)
  const tab = group.tabs.find(candidate => candidate.id === tabId)
  if (!hasColumns || tab?.type !== 'new') return undefined
  return {
    isBeside: !!findTabTable(group, tab.id),
    fill: (content: TabItem) => store.set(fillNewTabAtom, { tabId: tab.id, tab: content }),
    fillWith: (type: TabItem['type']) => {
      const tabs = store.get(tabsAtom)
      const read =
        tabs.find((item): item is BibleTab => item.id === store.get(leadTabIdAtom)) ??
        getLastReadText(tabs, store.get(cachedTabIdsAtom))
      const content = createTabBeside(type, read, store.get(savedParallelVersionsAtom))
      store.set(fillNewTabAtom, { tabId: tab.id, tab: content })
    },
  }
}
