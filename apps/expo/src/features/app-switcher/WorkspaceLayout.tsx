import ButtonTitles from './ButtonTitles'
import WorkspaceKeyboardShortcuts from './WorkspaceKeyboardShortcuts'
import { useTopBarArea } from '~helpers/useTopBarArea'
import { useBookPose, useReadingModeFollowsTheScreen } from '~helpers/useBookPose'
import GlobalCommandPalette from './commandPalette/GlobalCommandPalette'
import { finishPageTransition, navigateWithPageTransition } from '~navigation/pageTransition'
import { usePathname, useRouter } from 'expo-router'
import type { ReactNode } from 'react'
import { useEffect, useLayoutEffect, useState } from 'react'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { Platform, useWindowDimensions } from 'react-native'
import { SystemBars } from 'react-native-edge-to-edge'
import { setStatusBarHidden } from '../../../modules/bible-strong-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import {
  useWorkspaceRoutePanel,
  workspaceSidebarDockedAtom,
  workspaceSidebarHiddenAtom,
} from '~navigation/useWorkspaceRoutePanel'
import Box, { AnimatedBox, HStack, TouchableBox } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import { PAGE_BAR_BUTTON } from '~common/PageBar/usePageBarRoom'
import { isKidsPath, KIDS_READER_PATH } from '~features/kids/kidsConfig'
import { cardShadow, KIDS } from '~features/kids/kidsTheme'
import SharedBibleDOM from '~features/bible/SharedBibleDOM'
import CachedTabScreens from './CachedTabScreens'
import PhoneTabFollowing from './PhoneTabFollowing'
import ReaderBar from './ReaderBar'
import ReaderColumns from './ReaderColumns'
import { ReaderRelayoutProvider, WorkspaceReader } from './WorkspaceReader'
import WorkspaceSidebar from './WorkspaceSidebar'
import { HeaderSurfaceProvider, PAGE_SURFACE } from './headerSurface'
import { WorkspaceTilesProvider } from './workspaceTiles'
import { hasReaderBarAtom, sideBySideTabsAtom, tabColumnsAtom } from '~state/tabs'
import { READER_BAR_ROOM } from '~state/tabTables'
import BibleAudioMiniPlayer from '~features/bible-audio/ui/BibleAudioMiniPlayer'
import NewsMessagePeek from '~features/news/NewsMessagePeek'
import {
  readingControlsShownAtom,
  readingModeRoomAtom,
  readingScreenOpenAtom,
} from '~state/readingMode'
import { TabContextProvider } from './context/TabContext'
import { floatingMiniPlayerHeightAtom } from './utils/floatingMiniPlayer'
import { twMerge } from '~common/ui/classNames'
import { radii } from '~common/ui/surfaces'
import ReadingModeToolbar from '~features/bible/ReadingModeToolbar'
import { READING_MODE_BAR_ROOM } from '~features/bible/readingModeBarRoom'
import {
  useResponsiveWorkspace,
  WORKSPACE_FRAME_GAP,
  useWorkspaceSidebarWidth,
  workspaceSidebarVariant,
} from './utils/useResponsiveWorkspace'
import { DAILY_STORY_PATH, getWorkspacePageForPath, workspacePagePath } from './workspaceRoutes'
import { shortcutTitle } from '~features/keyboard-shortcuts/shortcutTitle'
import {
  WORKSPACE_SIDEBAR_BUTTON_HEIGHT,
  WORKSPACE_SIDEBAR_BUTTON_WIDTH,
  StatusBarRoomProvider,
  WorkspaceHeaderInsetProvider,
} from './workspaceHeaderInset'
import { IS_DESKTOP } from '~desktop/isDesktop'
import { useWindowControlsInset, useWindowMaterial } from './windowChrome'

/** Room between the sidebar button's edge and its icon. */
const SIDEBAR_BUTTON_ICON_INSET = 12
// Native draws the sidebar button in a grey circle, a little off the page's edge.
const NATIVE_SIDEBAR_BUTTON_MARGIN = 8
const NATIVE_SIDEBAR_BUTTON_CIRCLE = 36
/** The small audio player's width when it floats over a page, the sidebar hidden. */
const FLOATING_MINI_PLAYER_WIDTH = 300
/** Room kept between the floating player and the reader's footer above it. */
const FLOATING_MINI_PLAYER_GAP = 8

/** The small audio player over the page; the reader's footer rises above it. */
function FloatingMiniPlayer({ bottom, centered }: { bottom: number; centered: boolean }) {
  const setHeight = useSetAtom(floatingMiniPlayerHeightAtom)
  const { width } = useWindowDimensions()
  useEffect(() => () => setHeight(0), [setHeight])

  return (
    <Box
      className="absolute z-20 gap-[8px]"
      style={{
        // Held like a book, it sits in the middle, over the fold, between the two pages.
        left: centered ? (width - FLOATING_MINI_PLAYER_WIDTH) / 2 : 12,
        bottom,
        width: FLOATING_MINI_PLAYER_WIDTH,
      }}
      onLayout={event => {
        const { height } = event.nativeEvent.layout
        setHeight(height > 0 ? height + FLOATING_MINI_PLAYER_GAP : 0)
      }}
    >
      <NewsMessagePeek floating />
      <BibleAudioMiniPlayer variant="card" />
    </Box>
  )
}

// global.web.css animates the sidebar on the web; native runs the same motion through Reanimated.
/** How long the reader's web page takes to lay itself out again at a new width. */
const READER_RELAYOUT_MS = 50
const SidebarMotionBox = Platform.OS === 'web' ? Box : AnimatedBox

/** Reading mode's bar floats at the window's top on the web (ReadingModeToolbar.web), under the
 * status bar on Android (ReadingModeToolbar.android): its gap and its room. */
const READING_MODE_WEB_BAR_ROOM = 12 + READING_MODE_BAR_ROOM
const READING_MODE_ANDROID_BAR_ROOM = 8 + READING_MODE_BAR_ROOM

// The status bar's room in each window size seen so far this session.
const statusBarRooms = new Map<string, { top: number; left: number; right: number }>()

/**
 * The status bar's room in reading mode: the safe area last seen in this window size with the
 * status bar on screen. Reading mode is entered from a screen with the status bar, so its room is
 * known before it hides; turned to a size never seen with the status bar, the room grows at the
 * first tap. The last one seen, not the largest: an iPhone Duo held one way or the other way up
 * has the same size, its status bar's column on one side or the other, and the largest room
 * of both kept an empty column on each side (2026-12-18).
 */
const useReadingModeRoom = (bookPose: boolean) => {
  const insets = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const setRoom = useSetAtom(readingModeRoomAtom)
  const pose = `${width}x${height}`
  const known = statusBarRooms.get(pose)
  // The status bar hidden, the safe area loses its room on every side: the one remembered stands.
  const statusBarShown = insets.top > 0 || insets.left > 0 || insets.right > 0
  const statusBarRoom =
    statusBarShown || !known ? { top: insets.top, left: insets.left, right: insets.right } : known
  // The buttons of the web and Android float over the pages' top margin (ReadingModeBar): the text
  // starts below them. Only the status bar's room is remembered: remembering the buttons' too, the
  // room grew by their height at each tap on Android (2026-12-18).
  const room = {
    ...statusBarRoom,
    top:
      Platform.OS === 'web'
        ? READING_MODE_WEB_BAR_ROOM
        : statusBarRoom.top + (Platform.OS === 'android' ? READING_MODE_ANDROID_BAR_ROOM : 0),
  }
  useEffect(() => {
    statusBarRooms.set(pose, statusBarRoom)
    if (bookPose) setRoom(room)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookPose, pose, room.top, room.left, room.right])
}

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const router = useRouter()
  const pathname = usePathname()
  const insets = useSafeAreaInsets()
  const sidebarWidth = useWorkspaceSidebarWidth()
  // A hidden sidebar still covers the left safe area, so the content's edge never moves.
  const collapsedSidebarWidth = insets.left
  // On a phone or a tablet the sidebar opens and closes at once: sliding, it made the page jump
  // (2026-12-18).
  const sidebarTransition = Platform.OS === 'web' ? {} : { transitionDuration: 0 }
  useLayoutEffect(() => {
    finishPageTransition()
  }, [pathname])
  const isWide = useResponsiveWorkspace()
  const topBar = useTopBarArea()
  const panel = useWorkspaceRoutePanel()
  const [sidebarHidden, setSidebarHidden] = useAtom(workspaceSidebarHiddenAtom)
  const [overlayOpen, setOverlayOpen] = useState(false)
  const setSidebarDocked = useSetAtom(workspaceSidebarDockedAtom)
  // Too narrow for the sidebar beside the page (an iPhone Duo or a small iPad in portrait), it
  // opens over the page, as on the web, instead of squeezing it.
  // In reading mode the page takes the whole screen: the sidebar folds away, its button too.
  const inKids = isKidsPath(panel.basePath ?? pathname)
  useReadingModeFollowsTheScreen(inKids)
  const bookPose = useBookPose()
  // Reading mode is a screen of the stack (app/reading.tsx): folding an iPhone Duo like a book
  // opens it, unfolding it or turning to a screen too small for it closes it.
  // Open while its screen is mounted, also under a sheet route opened from it (a tag, a note):
  // the pathname is then the sheet's, and the reader must stay on the reading screen.
  const readingRouteOpen = useAtomValue(readingScreenOpenAtom)
  const setReadingScreenOpen = useSetAtom(readingScreenOpenAtom)
  useEffect(() => {
    // The web has no route for it: the workspace's reader fills the window where it is.
    if (Platform.OS === 'web') setReadingScreenOpen(bookPose)
    else if (bookPose && !readingRouteOpen) router.push('/reading')
    else if (!bookPose && readingRouteOpen && router.canGoBack()) router.back()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookPose])
  // Reading mode shows the pages alone, without the status bar; a tap brings it back with the
  // buttons, as in Books. On iOS through the app's root view controller
  // (modules/bible-strong-status-bar): an app built on UIScene ignores SystemBars.
  const readingControlsShown = useAtomValue(readingControlsShownAtom)
  useEffect(() => {
    if (!bookPose || Platform.OS !== 'ios') return
    return () => setStatusBarHidden(false)
  }, [bookPose])
  useEffect(() => {
    if (!bookPose || Platform.OS === 'web') return
    if (Platform.OS === 'ios') {
      setStatusBarHidden(!readingControlsShown)
      return
    }
    const bars = SystemBars.pushStackEntry({ hidden: { statusBar: !readingControlsShown } })
    return () => SystemBars.popStackEntry(bars)
  }, [bookPose, readingControlsShown])
  useReadingModeRoom(bookPose)
  // A child's story, open like a book, takes the whole window: no sidebar, no frame, no button.
  const storyFillsWindow = (panel.basePath ?? pathname) === KIDS_READER_PATH
  // Laid out as windows, the sidebar holds its own button while it shows (WorkspaceSidebar).
  const hasSideBySideTabs = useAtomValue(sideBySideTabsAtom)
  // The children's section opens without the sidebar, which comes back as it was after it.
  const overlayMode = !panel.sidebarDocked || bookPose || inKids
  // What the width allows, whatever the page: it decides whether the sidebar docks again after it.
  useLayoutEffect(() => {
    setSidebarDocked(panel.sidebarDocked)
  }, [panel.sidebarDocked, setSidebarDocked])
  const sidebarVisible = isWide && (overlayMode ? overlayOpen : !sidebarHidden)
  const sidebarBesideContent = isWide && !overlayMode && !sidebarHidden
  const sidebarHoldsButton =
    Platform.OS === 'web' && hasSideBySideTabs && !IS_DESKTOP && sidebarVisible
  // The sidebar's button stands where iOS places the native back button of the children's pages.
  const hidesSidebarButton =
    bookPose || storyFillsWindow || (Platform.OS === 'ios' && inKids) || sidebarHoldsButton
  // Reading mode on the web: the reader fills the window, over the panel. Its pages are laid out
  // on the window's width (bookPages.ts), as in the WebView of the native apps.
  const webReadingMode = Platform.OS === 'web' && bookPose
  const inset =
    isWide && workspaceSidebarVariant === 'inset' && !webReadingMode && !storyFillsWindow
  // The inset panel keeps its gap on the left only when no sidebar sits beside it.
  const contentLeft = sidebarBesideContent ? sidebarWidth : inset ? WORKSPACE_FRAME_GAP : 0
  // The reader is a web page: resized, it shows its former layout at its new place for a frame or
  // two before laying itself out again. It stays hidden that long when the sidebar or the panel
  // change its width (2026-12-18). Leaving reading mode, the window has resized it before this
  // runs: hiding it then would only blink a page already laid out.
  const readerFrameKey = `${contentLeft}:${panel.open ? panel.reservedWidth : 0}`
  const [settledReaderFrame, setSettledReaderFrame] = useState({ key: readerFrameKey, bookPose })
  const leavingBookPose = settledReaderFrame.bookPose && !bookPose
  const readerRelayingOut =
    Platform.OS !== 'web' && settledReaderFrame.key !== readerFrameKey && !leavingBookPose
  useEffect(() => {
    if (leavingBookPose) setSettledReaderFrame({ key: readerFrameKey, bookPose })
  }, [leavingBookPose, readerFrameKey, bookPose])
  useEffect(() => {
    if (!readerRelayingOut) return
    const timer = setTimeout(
      () => setSettledReaderFrame({ key: readerFrameKey, bookPose }),
      READER_RELAYOUT_MS
    )
    return () => clearTimeout(timer)
  }, [readerRelayingOut, readerFrameKey, bookPose])
  // Without the sidebar beside it, the page reaches the window buttons of the desktop app on
  // macOS: the sidebar button, and the page headers with it, move past them.
  const windowControlsInset = useWindowControlsInset()
  // Over the macOS window's tinted material, the shell paints no ground (`windowChrome`).
  const windowMaterial = useWindowMaterial()
  const sidebarButtonLeft =
    Platform.OS !== 'web'
      ? NATIVE_SIDEBAR_BUTTON_MARGIN
      : sidebarBesideContent
        ? 0
        : Math.max(0, windowControlsInset - contentLeft - SIDEBAR_BUTTON_ICON_INSET)
  useEffect(() => {
    setOverlayOpen(false)
  }, [overlayMode, isWide, pathname])
  // Web sheets render through a body portal, outside the workspace DOM tree.
  useEffect(() => {
    if (Platform.OS !== 'web') return
    document.documentElement.style.setProperty('--workspace-content-left', `${contentLeft}px`)
    return () => {
      document.documentElement.style.removeProperty('--workspace-content-left')
    }
  }, [contentLeft])

  const isWorkspace = pathname === '/'
  // A form sheet opened over a tab leaves the tab on screen and selected in the sidebar.
  const basePath = panel.basePath ?? pathname
  const showsReader = basePath === '/' || panel.showsStudy
  // Side by side on the web, the Tabs and the panel are tiles of their own on the canvas; the frame
  // that holds a page alone then keeps its place, but shows nothing (ADR-0137).
  const hasTabColumns = useAtomValue(tabColumnsAtom) !== null
  const separatesPanel = Platform.OS === 'web' && inset && hasSideBySideTabs && panel.showsStudy
  // A bar under the Tabs holds those put away and the way to a new one.
  const hasReaderBar = useAtomValue(hasReaderBarAtom) && Platform.OS === 'web' && inset
  const isTiled =
    separatesPanel ||
    (Platform.OS === 'web' && inset && (hasTabColumns || hasReaderBar) && showsReader)
  const readerBarRoom = hasReaderBar && showsReader ? READER_BAR_ROOM : 0
  const panelGap = separatesPanel && panel.reservedWidth > 0 ? WORKSPACE_FRAME_GAP : 0
  const readerRight = panel.open && !webReadingMode ? panel.reservedWidth + panelGap : 0
  // Strobi's bubble stands in the corner of the last Tab, above the bar (assistant-modal.css). Beside
  // the Tabs, the panel has that corner.
  const bubbleLift = panel.open ? 0 : readerBarRoom
  useEffect(() => {
    if (!bubbleLift) return
    document.documentElement.style.setProperty('--reader-bar-room', `${bubbleLift}px`)
    return () => {
      document.documentElement.style.removeProperty('--reader-bar-room')
    }
  }, [bubbleLift])
  // A meditation fills the page and has its own music button: no small player over it, and its
  // music does not show in the sidebar either.
  const showsStory = basePath === DAILY_STORY_PATH || storyFillsWindow
  // The sidebar is about to open a page, which stands on its own.
  const leaveForPage = () => {
    setOverlayOpen(false)
    if (panel.overGrowingPage) router.dismissTo('/')
  }
  const visitPage = (page: 'home' | 'settings') => {
    if (pathname === workspacePagePath[page]) {
      setOverlayOpen(false)
      return
    }
    leaveForPage()
    navigateWithPageTransition(workspacePagePath[page], () => router.push(workspacePagePath[page]))
  }

  const toggleSidebar = () => {
    if (overlayMode) setOverlayOpen(value => !value)
    else setSidebarHidden(value => !value)
  }

  return (
    <HStack
      className="flex-1 bg-canvas overflow-hidden"
      style={windowMaterial ? { backgroundColor: 'transparent' } : undefined}
    >
      {(Platform.OS !== 'web' || !isWide) && <PhoneTabFollowing />}
      <GlobalCommandPalette />
      <ButtonTitles />
      <WorkspaceKeyboardShortcuts
        toggleSidebar={() => {
          if (isWide) toggleSidebar()
        }}
      />
      {isWide && (
        <SidebarMotionBox
          testID="workspace-sidebar-motion"
          pointerEvents={sidebarVisible ? 'auto' : 'none'}
          aria-hidden={!sidebarVisible}
          style={{
            ...sidebarTransition,
            ...(Platform.OS === 'web' ? {} : { transitionProperty: ['width', 'transform'] }),
            width: overlayMode || sidebarVisible ? sidebarWidth : collapsedSidebarWidth,
            overflow: 'hidden',
            alignSelf: 'stretch',
            ...(overlayMode
              ? {
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  zIndex: 30,
                  transform: [{ translateX: sidebarVisible ? 0 : -sidebarWidth }],
                }
              : {}),
          }}
        >
          <SidebarMotionBox
            testID="workspace-sidebar-inner"
            style={{
              ...sidebarTransition,
              ...(Platform.OS === 'web' ? {} : { transitionProperty: 'transform' }),
              width: sidebarWidth,
              flex: 1,
              ...(workspaceSidebarVariant === 'floating' ? { padding: WORKSPACE_FRAME_GAP } : {}),
              transform: [{ translateX: !overlayMode && !sidebarVisible ? -sidebarWidth : 0 }],
            }}
          >
            <WorkspaceSidebar
              docked={!overlayMode}
              openHome={() => visitPage('home')}
              openMenu={() => visitPage('settings')}
              activePage={getWorkspacePageForPath(basePath)}
              isContentActive={showsReader}
              hideMusic={showsStory}
              onHide={sidebarHoldsButton ? toggleSidebar : undefined}
              onSelectContent={() => {
                setOverlayOpen(false)
                if (isWorkspace) return
                // Native goes back to the tabs' route, which holds the reader: pushed again, the
                // stack would hold two of them. The web adds the visit to the browser's history.
                if (Platform.OS === 'web') router.push('/')
                else router.dismissTo('/')
              }}
              onNavigate={leaveForPage}
            />
          </SidebarMotionBox>
        </SidebarMotionBox>
      )}
      {isWide && overlayMode && (
        <TouchableBox
          testID="workspace-sidebar-backdrop"
          aria-hidden={!sidebarVisible}
          // In the style: React Native's TouchableOpacity drops the `pointerEvents` prop, and on
          // Android an invisible view still takes the touches. The closed sidebar's backdrop then
          // blocked the whole page of a tablet held upright (28.5.2).
          style={{
            opacity: sidebarVisible ? 1 : 0,
            pointerEvents: sidebarVisible ? 'auto' : 'none',
          }}
          className="absolute inset-0 z-20 bg-black/20"
          accessibilityRole="button"
          accessibilityLabel={t('Fermer')}
          onPress={() => setOverlayOpen(false)}
        />
      )}
      <Box
        testID="workspace-main-surface"
        className={
          inset
            ? twMerge(
                'flex-1 min-w-0 overflow-hidden bg-background border border-border',
                isTiled && 'bg-transparent border-transparent'
              )
            : 'flex-1 min-w-0'
        }
        style={
          inset
            ? {
                margin: WORKSPACE_FRAME_GAP,
                marginLeft: sidebarBesideContent ? 0 : WORKSPACE_FRAME_GAP,
                borderRadius: radii.control,
              }
            : undefined
        }
      >
        {/* Page headers leave this button's room, so it never moves their content. */}
        {isWide && !hidesSidebarButton && (
          <Box
            className="absolute z-20 bg-transparent"
            // On the row page headers raise beside an iPhone Duo's status bar (useTopBarArea).
            style={{ top: topBar.top, left: sidebarButtonLeft }}
          >
            <TouchableBox
              testID="workspace-sidebar-toggle"
              className="items-center justify-center"
              style={{
                width: WORKSPACE_SIDEBAR_BUTTON_WIDTH,
                height: WORKSPACE_SIDEBAR_BUTTON_HEIGHT,
              }}
              onPress={toggleSidebar}
              ref={shortcutTitle(
                'sidebar',
                t(sidebarVisible ? 'workspace.hideSidebar' : 'workspace.showSidebar')
              )}
              accessibilityRole="button"
              accessibilityLabel={t(
                sidebarVisible ? 'workspace.hideSidebar' : 'workspace.showSidebar'
              )}
            >
              {Platform.OS !== 'web' ? (
                <Box
                  className="items-center justify-center rounded-full bg-light-grey"
                  style={{
                    width: NATIVE_SIDEBAR_BUTTON_CIRCLE,
                    height: NATIVE_SIDEBAR_BUTTON_CIRCLE,
                  }}
                >
                  <FeatherIcon name="sidebar" size={18} />
                </Box>
              ) : (
                // Over the children's paintings it stands on paper, like the page's own buttons.
                <Box
                  className="items-center justify-center rounded-full"
                  style={
                    inKids && {
                      width: PAGE_BAR_BUTTON,
                      height: PAGE_BAR_BUTTON,
                      backgroundColor: KIDS.paper,
                      boxShadow: cardShadow,
                    }
                  }
                >
                  <FeatherIcon name="sidebar" size={18} color={inKids ? KIDS.ink : undefined} />
                </Box>
              )}
            </TouchableBox>
          </Box>
        )}
        <WorkspaceHeaderInsetProvider
          value={
            isWide && !hidesSidebarButton ? sidebarButtonLeft + WORKSPACE_SIDEBAR_BUTTON_WIDTH : 0
          }
        >
          <WorkspaceTilesProvider value={isTiled}>
            <StatusBarRoomProvider value={topBar.trailing}>
              <Box className="flex-1 min-h-0">
                {/* Native mounts it once for both layouts. Parked (always on iOS, between Bible tabs
            on Android), its page must stay under every page: inside the moved reader it would
            cover the compact tab grid. A Bible tab still pulls it into its own host. */}
                {Platform.OS !== 'web' && <SharedBibleDOM />}
                {/* Native shows the reader in the tabs' own route (WideTabScreen), under the pages
            and sheets of the stack. The web keeps it beside the stack, for its side panel. */}
                {isWide && Platform.OS === 'web' && (
                  <Box
                    testID="workspace-reader-motion"
                    dataSet={{ assistantSurface: 'reader' }}
                    className="absolute inset-0"
                    style={{
                      display: showsReader ? 'flex' : 'none',
                      right: readerRight,
                      bottom: readerBarRoom,
                      zIndex: webReadingMode ? 1 : undefined,
                    }}
                  >
                    <TabContextProvider>
                      <CachedTabScreens />
                      <SharedBibleDOM />
                    </TabContextProvider>
                    <ReaderColumns />
                  </Box>
                )}
                {readerBarRoom > 0 && <ReaderBar right={readerRight} />}
                {/* The web has no route for reading mode: its buttons float over the reader here. */}
                {/* A panel open over the pages keeps its side: the buttons stay left of it. */}
                {Platform.OS === 'web' && bookPose && (
                  <Box
                    className="absolute inset-0"
                    pointerEvents="box-none"
                    style={{ right: panel.showsStudy ? panel.reservedWidth : 0, zIndex: 10 }}
                  >
                    <ReadingModeToolbar />
                  </Box>
                )}
                {/* Mounted once for both layouts: crossing the wide layout's width moves the reader
            into the other layout's host instead of rebuilding it. Its own view sends the touches
            over the host to the reader: it stays under the stack, so the pages get theirs first. */}
                {Platform.OS !== 'web' && (
                  <WorkspaceReader
                    layout={readingRouteOpen ? 'reading' : isWide ? 'wide' : 'compact'}
                  />
                )}
                <Box
                  testID={panel.showsStudy ? 'workspace-panel-slot' : undefined}
                  dataSet={
                    Platform.OS === 'web'
                      ? { assistantSurface: panel.showsStudy ? 'panel' : 'reader' }
                      : undefined
                  }
                  className="flex-1 overflow-hidden"
                  style={{
                    // The web's tabs route is empty: the reader beside the stack shows through.
                    display: Platform.OS === 'web' && isWide && isWorkspace ? 'none' : 'flex',
                    ...(panel.showsStudy
                      ? {
                          position: 'absolute',
                          top: 0,
                          bottom: 0,
                          right: 0,
                          width: panel.reservedWidth,
                          // Reading mode's pages fill the window (their layout reads its width): a
                          // note, a link or a pericope opens over them, as a sheet does natively.
                          ...(webReadingMode && { zIndex: 2 }),
                        }
                      : undefined),
                  }}
                >
                  <ReaderRelayoutProvider value={readerRelayingOut}>
                    <HeaderSurfaceProvider value={PAGE_SURFACE}>{children}</HeaderSurfaceProvider>
                  </ReaderRelayoutProvider>
                </Box>
              </Box>
            </StatusBarRoomProvider>
          </WorkspaceTilesProvider>
        </WorkspaceHeaderInsetProvider>
        {/* With the sidebar hidden, the small audio player floats where it would be. */}
        {isWide && !sidebarVisible && !showsStory && (
          <FloatingMiniPlayer bottom={12 + insets.bottom + readerBarRoom} centered={bookPose} />
        )}
      </Box>
    </HStack>
  )
}
