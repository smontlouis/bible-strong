import { Platform, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

// Share the tablet layout across platforms; narrower windows use mobile navigation.
export const WORKSPACE_SIDEBAR_BREAKPOINT = 768
export const WORKSPACE_SIDEBAR_WIDTH = 260

/**
 * How the web workspace frames its sidebar and main surface:
 * - `inset`: the main surface is a rounded panel set into the sidebar's ground.
 * - `floating`: the sidebar is a rounded card floating beside a flat main surface.
 * - `sidebar`: a flat sidebar split from the main surface by a hairline.
 */
export type WorkspaceSidebarVariant = 'inset' | 'floating' | 'sidebar'
export const WORKSPACE_SIDEBAR_VARIANT: WorkspaceSidebarVariant = 'inset'
/** Gap between the window edge and a framed surface (inset panel or floating sidebar). */
export const WORKSPACE_FRAME_GAP = 8

/** Native tablets keep the flat sidebar. */
export const workspaceSidebarVariant: WorkspaceSidebarVariant =
  Platform.OS === 'web' ? WORKSPACE_SIDEBAR_VARIANT : 'sidebar'

/**
 * On a phone or tablet, a window that is roomy both ways takes the tablet layout below the
 * breakpoint too: an iPhone Duo open in portrait (669 x 951 pt) is a small tablet. Folded in
 * landscape (678 x 466) it stays a phone, as does a narrow iPad Split View.
 */
export const WORKSPACE_SIDEBAR_ROOMY_MIN = 640

export const isResponsiveWorkspace = ({ width, height }: { width: number; height: number }) =>
  width >= WORKSPACE_SIDEBAR_BREAKPOINT ||
  (Platform.OS !== 'web' &&
    width >= WORKSPACE_SIDEBAR_ROOMY_MIN &&
    height >= WORKSPACE_SIDEBAR_ROOMY_MIN)

export const useResponsiveWorkspace = () => isResponsiveWorkspace(useWindowDimensions())

/** The sidebar also covers the left safe area, under a landscape iPhone's camera. */
export const useWorkspaceSidebarWidth = () => WORKSPACE_SIDEBAR_WIDTH + useSafeAreaInsets().left
