import type { ReactNode } from 'react'
import { Platform } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { WithoutWorkspaceHeaderInset } from '~features/app-switcher/workspaceHeaderInset'

const sideEdges = ['left', 'right'] as const
const fill = { flex: 1 }

// iOS opens these routes in a sheet, away from the sidebar button. Android opens them as pages
// beneath it (createFormSheetOptions), so their headers keep its room.
// The sheet clears a side safe area only where it runs under one: an iPhone Duo folded keeps its
// camera in a column on the side, and a full-width sheet reaches under it.
const ModalRouteFrame = ({ children }: { children: ReactNode }) =>
  Platform.OS === 'ios' ? (
    <WithoutWorkspaceHeaderInset>
      <SafeAreaView edges={sideEdges} style={fill}>
        {children}
      </SafeAreaView>
    </WithoutWorkspaceHeaderInset>
  ) : (
    children
  )

export default ModalRouteFrame
