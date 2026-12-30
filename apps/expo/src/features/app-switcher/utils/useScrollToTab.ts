import { useAtomValue } from 'jotai/react'
import { activeGroupAtom } from '~state/tabs'
import { useGridCells } from '../AppSwitcherScreen/TabSetFrame'
import { useAppSwitcherContext } from '../AppSwitcherContext'

interface ScrollOptions {
  animated?: boolean // défaut: false (comportement actuel)
}

/**
 * Hook that provides a function to scroll the FlashList to show a specific tab.
 */
const useScrollToTab = () => {
  const { flashListRefs } = useAppSwitcherContext()
  const cells = useGridCells(useAtomValue(activeGroupAtom))

  const scrollToTab = async (index: number, options: ScrollOptions = {}) => {
    const { animated = false } = options

    const flashListRef = flashListRefs.getActiveRef()
    await flashListRef?.current?.scrollToIndex({
      // Around the Tabs kept together, the list holds empty cells as well.
      index: Math.max(
        0,
        cells.findIndex(({ tabIndex }) => tabIndex === index)
      ),
      animated,
      viewOffset: -200,
    })
  }

  return scrollToTab
}

export default useScrollToTab
