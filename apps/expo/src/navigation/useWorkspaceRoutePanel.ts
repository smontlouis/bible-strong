import { useRootNavigationState, useSegments } from 'expo-router'
import { atom, useAtomValue } from 'jotai'
import { Platform, useWindowDimensions } from 'react-native'
import {
  WORKSPACE_FRAME_GAP,
  WORKSPACE_SIDEBAR_WIDTH,
  workspaceSidebarVariant,
} from '~features/app-switcher/utils/useResponsiveWorkspace'
import { incomingLinkPendingAtom } from '~features/app-switcher/IncomingLinkGate'
import { GROWING_ROUTES, SHEET_ROUTES } from './sheetPresentation'
import { resolveWorkspaceLayout } from './workspaceLayoutPolicy'
export { WORKSPACE_ROUTE_PANEL_WIDTH } from './workspaceLayoutPolicy'

export const WORKSPACE_ROUTE_PANEL_BREAKPOINT = 768
export const workspaceSidebarDockedAtom = atom(true)
export const workspacePanelClosingAtom = atom(false)
export const workspaceSidebarHiddenAtom = atom(false)
/** Columns of the Tabs side by side; 0 where Tabs cannot stand side by side. */
export const workspaceReaderColumnsAtom = atom(0)
const panelRoutes = new Set(['(timeline-search)', '(explore)', '(commentary)', 'strong'])

type StackRoute = { name: string; state?: { index?: number; routes: { name: string }[] } }

/** The path of a page of the root stack. The children's stories are a stack of their own in it. */
const pathOf = ({ name, state }: StackRoute) => {
  if (name === 'index') return '/'
  const page = name === 'kids' ? state?.routes[state.index ?? 0]?.name : undefined
  return page && page !== 'index' ? `/${name}/${page}` : `/${name}`
}

export function useWorkspaceRoutePanel() {
  const { width } = useWindowDimensions()
  const closing = useAtomValue(workspacePanelClosingAtom)
  const sidebarHidden = useAtomValue(workspaceSidebarHiddenAtom)
  const wasDocked = useAtomValue(workspaceSidebarDockedAtom)
  const readerColumns = useAtomValue(workspaceReaderColumnsAtom)
  const segments = useSegments()
  const state = useRootNavigationState()
  // The route of an Incoming link becomes a Tab: its panel never opens (ADR-0108).
  const incomingLinkPending = useAtomValue(incomingLinkPendingAtom)
  const enabled = Platform.OS === 'web' && width >= WORKSPACE_ROUTE_PANEL_BREAKPOINT
  const open = enabled && panelRoutes.has(segments[0] as string) && !incomingLinkPending
  const { sidebarDocked, panelWidth } = resolveWorkspaceLayout({
    // The inset panel gives up its frame gap on both sides.
    width: workspaceSidebarVariant === 'inset' ? width - 2 * WORKSPACE_FRAME_GAP : width,
    sidebarWidth: WORKSPACE_SIDEBAR_WIDTH,
    panelOpen: open,
    sidebarHidden,
    wasDocked,
    readerColumns,
  })
  const workspaceState = state?.routes.find(route => route.name === '__root')?.state ?? state
  const routes = workspaceState?.routes.slice(0, (workspaceState.index ?? 0) + 1) ?? []
  // On iOS every route from the first sheet up is a sheet (`isPageOverSheet`): the page that stays
  // on screen is the one under that first sheet, even when a page was opened over it.
  const firstSheetIndex =
    Platform.OS === 'ios' ? routes.findIndex(route => SHEET_ROUTES.has(route.name)) : -1
  const baseIndex =
    firstSheetIndex >= 0
      ? firstSheetIndex - 1
      : routes.findLastIndex(route => !panelRoutes.has(route.name))
  const baseRoute = routes[baseIndex]
  const closeTarget =
    baseIndex >= 0 && workspaceState?.key
      ? { key: workspaceState.key, count: routes.length - 1 - baseIndex }
      : undefined
  // Under a sheet the page that stays on screen is the base route, not the sheet's own path.
  const basePath = baseRoute && baseIndex < routes.length - 1 ? pathOf(baseRoute) : undefined
  return {
    basePath,
    // A page pushed now would be a sheet on iOS (`GROWING_ROUTES`).
    overGrowingPage: Platform.OS === 'ios' && routes.some(route => GROWING_ROUTES.has(route.name)),
    // Too narrow to keep it beside the page, the sidebar floats over it (web, open iPhone Duo).
    sidebarDocked,
    closeTarget,
    enabled,
    open,
    panelWidth,
    reservedWidth: closing ? 0 : panelWidth,
    showsStudy: open && (!baseRoute || baseRoute.name === 'index'),
  }
}
