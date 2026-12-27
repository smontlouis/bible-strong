import { atom, useAtomValue, useSetAtom } from 'jotai'
import { createContext, useContext, useEffect, useId, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Portal, PortalHost } from 'react-native-teleport'
import { AnimatedBox } from '~common/ui/Box'
import { useTheme } from '~themes/ThemeProvider'
import CachedTabScreens from './CachedTabScreens'
import { BookSelectorSheetProvider } from '~features/bible/BookSelectorSheet/BookSelectorSheetProvider'
import { TabContextProvider } from './context/TabContext'

/** reading: reading mode's own screen (app/reading.tsx), over the workspace. */
export type WorkspaceReaderLayout = 'wide' | 'compact' | 'reading'

type MountedReaderHost = { layout: WorkspaceReaderLayout; name: string }

/**
 * The hosts are in routes (the tabs' and reading mode's): one can be missing, and a redirect to the
 * tabs can put a second one over the first. The last one mounted holds the reader, and the one
 * under it takes it back.
 */
const mountedReaderHostsAtom = atom<readonly MountedReaderHost[]>([])

const fill = StyleSheet.flatten([StyleSheet.absoluteFill, { pointerEvents: 'box-none' as const }])
const parked = StyleSheet.flatten([fill, { opacity: 0, pointerEvents: 'none' as const }])

/**
 * On iOS the portal's own view offers its reader every touch, also outside its bounds unless it
 * clips. With a page over the tabs' route the reader is out of the window, its place on screen is
 * unknown, and it took the touches of the sidebar beside it.
 */
const clipped = { overflow: 'hidden' as const }

/** How long the reader's web page takes to lay itself out again in reading mode's host, or back. */
const READING_RELAYOUT_MS = 150
/** Its fade back in, once laid out. */
const READING_FADE_IN_MS = 200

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
  const host = mountedHosts.findLast(candidate => candidate.layout === layout)
  const hasHost = host !== undefined
  const theme = useTheme()

  // Moved into reading mode's screen or back, the page shows its former layout at its new place for
  // a few frames: it leaves at once and comes back in a fade, over a ground of the page's colour.
  const placeKey = hasHost ? layout : 'parked'
  const [settledPlaceKey, setSettledPlaceKey] = useState(placeKey)
  const [fadingIn, setFadingIn] = useState(false)
  const relayingOut = settledPlaceKey !== placeKey && placeKey === 'reading'
  useEffect(() => {
    if (settledPlaceKey === placeKey) return
    if (!relayingOut) {
      setSettledPlaceKey(placeKey)
      return
    }
    const timer = setTimeout(() => {
      setSettledPlaceKey(placeKey)
      setFadingIn(true)
    }, READING_RELAYOUT_MS)
    return () => clearTimeout(timer)
  }, [placeKey, settledPlaceKey, relayingOut])
  useEffect(() => {
    if (!fadingIn) return
    const timer = setTimeout(() => setFadingIn(false), READING_FADE_IN_MS)
    return () => clearTimeout(timer)
  }, [fadingIn])

  return (
    <Portal hostName={host?.name} style={[hasHost ? fill : parked, clipped]}>
      {(relayingOut || fadingIn) && (
        <View style={[fill, { backgroundColor: theme.colors.reverse, pointerEvents: 'none' }]} />
      )}
      <AnimatedBox
        style={[
          fill,
          {
            opacity: relayingOut ? 0 : 1,
            transitionProperty: 'opacity',
            transitionDuration: fadingIn ? READING_FADE_IN_MS : 0,
          },
        ]}
      >
        {/* The book and version selectors sit with the reader, so that they open over
            reading mode's screen too */}
        <BookSelectorSheetProvider>
          <TabContextProvider>
            <CachedTabScreens />
          </TabContextProvider>
        </BookSelectorSheetProvider>
      </AnimatedBox>
    </Portal>
  )
}

/** Where the workspace reader shows in a layout: it fills the host's parent. */
export function WorkspaceReaderHost({ layout }: { layout: WorkspaceReaderLayout }) {
  const setMountedHosts = useSetAtom(mountedReaderHostsAtom)
  const name = `workspace-reader-${layout}-${useId()}`

  useEffect(() => {
    setMountedHosts(hosts => [...hosts, { layout, name }])
    return () => setMountedHosts(hosts => hosts.filter(host => host.name !== name))
  }, [layout, name, setMountedHosts])

  return <PortalHost name={name} style={fill} />
}

const ReaderRelayoutContext = createContext(false)

/** Whether the reader is laying itself out again at a new width (WorkspaceLayout). */
export const ReaderRelayoutProvider = ReaderRelayoutContext.Provider

/**
 * The wide layout's tabs route on native. The reader leaves at once while it lays itself out again
 * and comes back in a fade, over a ground of the page's own colour.
 */
export function WideTabScreen() {
  const relayingOut = useContext(ReaderRelayoutContext)
  const theme = useTheme()

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.reverse }}>
      <AnimatedBox
        testID="workspace-reader-motion"
        style={[
          fill,
          {
            opacity: relayingOut ? 0 : 1,
            transitionProperty: 'opacity',
            transitionDuration: relayingOut ? 0 : READING_FADE_IN_MS,
          },
        ]}
      >
        <WorkspaceReaderHost layout="wide" />
      </AnimatedBox>
    </View>
  )
}
