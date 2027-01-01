export const WORKSPACE_ROUTE_PANEL_WIDTH = 500
export const WORKSPACE_MIN_MAIN_WIDTH = 640
export const WORKSPACE_REDOCK_MARGIN = 48
const WORKSPACE_MIN_PANEL_WIDTH = 320

/** Evaluate docking with the sidebar present, even when manually hidden. This
 * avoids a feedback loop where hiding it immediately makes it eligible again. */
export function resolveWorkspaceLayout({
  width,
  sidebarWidth,
  panelOpen,
  sidebarHidden,
  wasDocked,
  readerColumns = 0,
}: {
  width: number
  sidebarWidth: number
  panelOpen: boolean
  sidebarHidden: boolean
  wasDocked: boolean
  /** Tabs side by side: the panel is one more column, no wider than the others. */
  readerColumns?: number
}) {
  const panelFor = (room: number) =>
    Math.min(
      WORKSPACE_ROUTE_PANEL_WIDTH,
      room * 0.45,
      readerColumns > 0 ? Math.max(WORKSPACE_MIN_PANEL_WIDTH, room / (readerColumns + 1)) : Infinity
    )
  const withSidebar = Math.max(0, width - sidebarWidth)
  const candidatePanel = panelOpen ? panelFor(withSidebar) : 0
  const minimum = WORKSPACE_MIN_MAIN_WIDTH + (wasDocked ? 0 : WORKSPACE_REDOCK_MARGIN)
  const sidebarDocked = withSidebar - candidatePanel >= minimum
  const availableWidth = Math.max(0, width - (sidebarDocked && !sidebarHidden ? sidebarWidth : 0))
  const panelWidth = panelFor(availableWidth)
  return { sidebarDocked, panelWidth, mainWidth: availableWidth - (panelOpen ? panelWidth : 0) }
}
