import type { ReactNode } from 'react'
import { Platform } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { HeaderSurfaceProvider } from '~features/app-switcher/headerSurface'
import { WithoutWorkspaceHeaderInset } from '~features/app-switcher/workspaceHeaderInset'
import { useOpenedFromTab } from './useOpenedFromTab'

const sideEdges = ['left', 'right'] as const
const fill = { flex: 1 }

// iOS opens these routes in a sheet, away from the sidebar button. Android opens them as pages
// beneath it (createFormSheetOptions), so their headers keep its room.
// The sheet clears a side safe area only where it runs under one: an iPhone Duo folded keeps its
// camera in a column on the side, and a full-width sheet reaches under it.
const ModalRouteFrame = ({ children }: { children: ReactNode }) => {
  const router = useRouter()
  // Opened from a Tab, a page can be kept with it; from the home or a page of its own, it cannot.
  const surface = useOpenedFromTab()
    ? { kind: 'panel' as const, isPassing: true, close: () => router.dismissTo('/') }
    : null

  const page = <HeaderSurfaceProvider value={surface}>{children}</HeaderSurfaceProvider>
  return Platform.OS === 'ios' ? (
    <WithoutWorkspaceHeaderInset>
      <SafeAreaView edges={sideEdges} style={fill}>
        {page}
      </SafeAreaView>
    </WithoutWorkspaceHeaderInset>
  ) : (
    page
  )
}

export default ModalRouteFrame
