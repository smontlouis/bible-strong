import { createContext, useContext, type ReactNode } from 'react'
import { HeaderSurfaceProvider } from './headerSurface'

/** Width of the sidebar button set at the left of a wide workspace's page header. */
export const WORKSPACE_SIDEBAR_BUTTON_WIDTH = 44
export const WORKSPACE_SIDEBAR_BUTTON_HEIGHT = 54

const WorkspaceHeaderInsetContext = createContext(0)

export const WorkspaceHeaderInsetProvider = WorkspaceHeaderInsetContext.Provider

/** Room a page header leaves at its left for the sidebar button. */
export const useWorkspaceHeaderInset = () => useContext(WorkspaceHeaderInsetContext)

/**
 * Room a page header leaves at its right for the status bar: on an iPhone Duo open in portrait
 * the row rises beside it (useTopBarArea, given by WorkspaceLayout). 0 in sheets and side panels.
 */
const StatusBarRoomContext = createContext(0)

export const StatusBarRoomProvider = StatusBarRoomContext.Provider

/**
 * Padding of a page header row: room for the sidebar button on its left and, on an iPhone Duo
 * open in portrait where the row rises beside the status bar (useTopBarArea), for the status
 * bar on its right.
 */
export const useHeaderRowPadding = () => ({
  paddingLeft: useWorkspaceHeaderInset(),
  paddingRight: useContext(StatusBarRoomContext),
})

/** Sheets and side panels open away from the sidebar button, and below the status bar. */
export const WithoutWorkspaceHeaderInset = ({ children }: { children: ReactNode }) => (
  <WorkspaceHeaderInsetContext.Provider value={0}>
    <StatusBarRoomContext.Provider value={0}>
      <HeaderSurfaceProvider value={null}>{children}</HeaderSurfaceProvider>
    </StatusBarRoomContext.Provider>
  </WorkspaceHeaderInsetContext.Provider>
)
