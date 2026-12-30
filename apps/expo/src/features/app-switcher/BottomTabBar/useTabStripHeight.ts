import { useAtomValue } from 'jotai/react'
import { appSwitcherModeAtom, keptTogetherAtom } from '~state/tabs'
import { useResponsiveWorkspace } from '../utils/useResponsiveWorkspace'

export const TAB_STRIP_BAR_HEIGHT = 44

/** What the names of the Tabs kept with the active one add to the tab bar, as its pages count it. */
export const useTabStripRoom = () => {
  const isWide = useResponsiveWorkspace()
  const hasSet = useAtomValue(keptTogetherAtom) !== undefined
  return hasSet && !isWide ? TAB_STRIP_BAR_HEIGHT : 0
}

/** The same on screen: the list of Tabs shows them together already. */
export const useTabStripHeight = () => {
  const room = useTabStripRoom()
  return useAtomValue(appSwitcherModeAtom) === 'view' ? room : 0
}
