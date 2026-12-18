import { atom, useAtomValue, useSetAtom } from 'jotai'
import { useEffect } from 'react'
import { StyleSheet } from 'react-native'
import { Portal, PortalHost } from 'react-native-teleport'
import CachedTabScreens from './CachedTabScreens'
import { TabContextProvider } from './context/TabContext'

/** reading: reading mode's own screen (app/reading.tsx), over the workspace. */
export type WorkspaceReaderLayout = 'wide' | 'compact' | 'reading'

const hostName = (layout: WorkspaceReaderLayout) => `workspace-reader-${layout}`

/** The compact switcher and reading mode's screens, which hold those hosts, are routes: they can be missing. */
const mountedReaderHostsAtom = atom<Partial<Record<WorkspaceReaderLayout, boolean>>>({})

const fill = StyleSheet.flatten([StyleSheet.absoluteFill, { pointerEvents: 'box-none' as const }])
const parked = StyleSheet.flatten([fill, { opacity: 0, pointerEvents: 'none' as const }])

/**
 * The Tab screens, mounted once for both layouts of the workspace.
 * Crossing the wide layout's width (an iPhone Duo folding or unfolding, a tablet rotating, Split
 * View) moves their native views into the other layout's host instead of rebuilding them: the
 * reader keeps its state, its sheets and its loaded page. Native only (react-native-teleport):
 * the web keeps rendering them in each layout.
 *
 * The shared Bible page stays out of it (WorkspaceLayout): parked, it must sit under every
 * page, and here it would cover the tab grid (iOS always parks it).
 *
 * The portal's own view, laid over the host, passes every touch there to the reader whatever
 * covers the host: render it under the views that must keep their touches (WorkspaceLayout).
 */
export function WorkspaceReader({ layout }: { layout: WorkspaceReaderLayout }) {
  const mountedHosts = useAtomValue(mountedReaderHostsAtom)
  // Without its host, the content stays here, out of sight, until the host mounts.
  const hasHost = layout === 'wide' || mountedHosts[layout] === true

  return (
    <Portal hostName={hostName(layout)} style={hasHost ? fill : parked}>
      <TabContextProvider>
        <CachedTabScreens />
      </TabContextProvider>
    </Portal>
  )
}

/** Where the workspace reader shows in a layout: it fills the host's parent. */
export function WorkspaceReaderHost({ layout }: { layout: WorkspaceReaderLayout }) {
  const setMountedHosts = useSetAtom(mountedReaderHostsAtom)

  useEffect(() => {
    if (layout === 'wide') return
    setMountedHosts(hosts => ({ ...hosts, [layout]: true }))
    return () => setMountedHosts(hosts => ({ ...hosts, [layout]: false }))
  }, [layout, setMountedHosts])

  return <PortalHost name={hostName(layout)} style={fill} />
}
