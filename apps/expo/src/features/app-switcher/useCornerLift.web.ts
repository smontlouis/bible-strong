import { useAtomValue } from 'jotai/react'
import { useWorkspaceRoutePanel } from '~navigation/useWorkspaceRoutePanel'
import { tabColumnsAtom } from '~state/tabs'
import { useHeaderSurface } from './headerSurface'
import { useResponsiveWorkspace } from './utils/useResponsiveWorkspace'

/** The bubble and the room around it (`assistant-modal.css`). */
const BUBBLE_ROOM = 66

/** How far a floating button stands above its corner, where Strobi's bubble takes that corner. */
export const useCornerLift = () => {
  const isWide = useResponsiveWorkspace()
  const surface = useHeaderSurface()
  const columns = useAtomValue(tabColumnsAtom)
  const tabId = surface?.kind === 'tab' ? surface.tabId : undefined
  const column = columns?.find(candidate => candidate.tabId === tabId)
  // Beside the tabs, the side panel has the corner.
  const isBesidePanel = useWorkspaceRoutePanel().open && surface?.kind === 'tab'
  const isInCorner = !isBesidePanel && (!column || (column.end > 0.99 && column.bottom > 0.99))
  return isWide && isInCorner ? BUBBLE_ROOM : 0
}
