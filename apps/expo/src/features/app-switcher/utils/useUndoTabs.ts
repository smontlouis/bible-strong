import { useStore } from 'jotai/react'
import { sideBySideTabsAtom, type TabGroup } from '~state/tabs'
import { rememberTabScroll } from './rememberTabScroll'
import { addTabUndoAtom } from './tabUndo'

/**
 * Keeps how to bring back Tabs that were closed or left the screen, as they were in `before`. The bar
 * under the Tabs offers it for a while, without a message over the text.
 */
export const useUndoTabs = () => {
  const store = useStore()
  return (message: string, before: TabGroup, tabIds: string[]) => {
    if (!store.get(sideBySideTabsAtom)) return
    store.set(addTabUndoAtom, { message, before, tabIds, goBackDown: rememberTabScroll(tabIds) })
  }
}
