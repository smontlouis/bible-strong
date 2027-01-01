import { atom, type PrimitiveAtom } from 'jotai/vanilla'
import { useState } from 'react'
import type { ViewStyle } from 'react-native'
import { TabCommandContext } from '~common/useTabCommands'
import Box from '~common/ui/Box'
import { getTabList, isListTab } from '~state/tabLists'
import type { TabItem } from '~state/tabs'
import { HeaderSurfaceProvider } from '../headerSurface'
import type { TabPagesProps } from './TabPages'

/** The Tab as its list last knew it: under an entry, the list neither changes nor writes. */
const createListAtom = (tabAtom: PrimitiveAtom<TabItem>) => {
  let list: TabItem | undefined
  return atom(
    get => {
      const tab = get(tabAtom)
      if (!list || isListTab(tab)) list = tab
      return list
    },
    (get, set, update: TabItem | ((tab: TabItem) => TabItem)) => {
      if (isListTab(get(tabAtom))) set(tabAtom, update)
    }
  ) as PrimitiveAtom<TabItem>
}

/**
 * A list gives its place in the Tab to what is chosen in it, and waits underneath: back on it, the
 * reader finds the same search, at the same place.
 */
export default function TabPages({ tab, tabAtom, renderTab, children }: TabPagesProps) {
  const isEntry = !!getTabList(tab)
  const [listAtom] = useState(() => createListAtom(tabAtom))
  const [list, setList] = useState<TabItem>()
  const [wasEntry, setWasEntry] = useState(isEntry)
  // Nothing moves until the reader goes from one to the other.
  const [hasMoved, setHasMoved] = useState(false)
  if (isListTab(tab) && list !== tab) setList(tab)
  if (wasEntry !== isEntry) {
    setWasEntry(isEntry)
    setHasMoved(true)
  }
  if (!isEntry && !isListTab(tab)) return children
  return (
    <>
      {list && (
        <Box
          key="list"
          className="absolute inset-0"
          style={isEntry ? ({ visibility: 'hidden' } as ViewStyle) : undefined}
          dataSet={hasMoved && !isEntry ? { tabPage: 'list' } : undefined}
        >
          <TabCommandContext.Provider value={isEntry ? undefined : tab.id}>
            <HeaderSurfaceProvider
              value={{ kind: 'tab', tabId: tab.id, list: isEntry ? 'covered' : 'shown' }}
            >
              {renderTab(list, listAtom)}
            </HeaderSurfaceProvider>
          </TabCommandContext.Provider>
        </Box>
      )}
      {isEntry && (
        <Box
          key="entry"
          className="absolute inset-0"
          dataSet={hasMoved ? { tabPage: 'entry' } : undefined}
        >
          {children}
        </Box>
      )}
    </>
  )
}
