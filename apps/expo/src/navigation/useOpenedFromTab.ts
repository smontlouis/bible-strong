import { useState } from 'react'
import { useAtomValue } from 'jotai/react'
import { compactWorkspaceDrawerAtom } from '~features/app-switcher/workspaceViewTracking'
import { useWorkspaceRoutePanel } from './useWorkspaceRoutePanel'

/** Whether the sheet around the caller was opened from a Tab, not from the home or another page. */
export const useOpenedFromTab = () => {
  const { basePath } = useWorkspaceRoutePanel()
  const drawer = useAtomValue(compactWorkspaceDrawerAtom)
  // The page under the sheet is known once the sheet is in the stack, and no longer when it leaves.
  const [openedFrom, setOpenedFrom] = useState(basePath)
  if (basePath && basePath !== openedFrom) setOpenedFrom(basePath)
  return openedFrom === '/' && !drawer
}
