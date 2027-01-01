import React, { act } from 'react'
import { create, type ReactTestRenderer } from 'react-test-renderer'
import WorkspaceLayout from '../WorkspaceLayout'
import WorkspaceSidebar from '../WorkspaceSidebar'
import { Platform } from 'react-native'

const mockPlatform = Platform as { OS: string }

let mockPath = '/note'
let mockShowsStudy = true
let mockBasePath: string | undefined
let mockSidebarDocked = true
let mockOverGrowingPage = false
const mockRouterPush = jest.fn()
const mockRouterDismissTo = jest.fn()
jest.mock('expo-router', () => ({
  usePathname: () => mockPath,
  useRouter: () => ({
    push: mockRouterPush,
    dismissTo: mockRouterDismissTo,
    back: jest.fn(),
    canGoBack: () => false,
  }),
}))
jest.mock('react-native', () => ({
  Platform: { OS: 'web' },
  useWindowDimensions: () => ({ width: 1600 }),
}))
let mockBookPose = false
jest.mock('~helpers/useBookPose', () => ({
  useBookPose: () => mockBookPose,
  useReadingModeFollowsTheScreen: () => undefined,
}))
jest.mock('~features/bible/BookPageCurl', () => () => null)
jest.mock('~features/bible/ReadingModeToolbar', () => 'ReadingModeToolbar')
jest.mock('~features/bible/useBookPageCurl', () => ({ useBookPageCurl: () => false }))
jest.mock('react-native-edge-to-edge', () => ({
  SystemBars: { pushStackEntry: jest.fn(), popStackEntry: jest.fn() },
}))
let mockSidebarHidden = false
/** Tabs side by side on the web, a hidden setting (ADR-0137). */
let mockSideBySide = false
let mockTabColumns: object[] | null = null
jest.mock('~state/tabs', () => ({
  hasReaderBarAtom: 'readerBar',
  sideBySideTabsAtom: 'sideBySide',
  tabColumnsAtom: 'columns',
}))
jest.mock('jotai', () => ({
  useAtom: () => [mockSidebarHidden, jest.fn()],
  useAtomValue: (atom: unknown) =>
    atom === 'sideBySide' ? mockSideBySide : atom === 'columns' ? mockTabColumns : null,
  useSetAtom: () => jest.fn(),
}))
jest.mock('react-native-reanimated', () => ({
  cubicBezier: () => 'cubic-bezier',
  useReducedMotion: () => false,
}))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
jest.mock('~navigation/pageTransition', () => ({
  finishPageTransition: jest.fn(),
  navigateWithPageTransition: (_path: string, navigate: () => void) => navigate(),
}))
jest.mock('~navigation/useWorkspaceRoutePanel', () => ({
  useWorkspaceRoutePanel: () => ({
    open: true,
    basePath: mockBasePath,
    showsStudy: mockShowsStudy,
    reservedWidth: 500,
    sidebarDocked: mockSidebarDocked,
    overGrowingPage: mockOverGrowingPage,
  }),
  workspaceSidebarDockedAtom: {},
  workspaceSidebarHiddenAtom: {},
}))
jest.mock('~common/ui/Box', () => ({
  __esModule: true,
  default: 'Box',
  HStack: 'HStack',
  TouchableBox: 'TouchableBox',
}))
jest.mock('~common/ui/Icon', () => ({ FeatherIcon: 'Icon' }))
jest.mock('~features/bible/SharedBibleDOM', () => 'SharedBibleDOM')
jest.mock('~features/news/NewsMessagePeek', () => 'NewsMessagePeek')
jest.mock('~features/kids/kidsTheme', () => ({ KIDS: {}, cardShadow: '' }))
jest.mock('../CachedTabScreens', () => 'CachedTabScreens')
jest.mock('../PhoneTabFollowing', () => 'PhoneTabFollowing')
jest.mock('../WorkspaceSidebar', () => 'WorkspaceSidebar')
jest.mock('~features/bible-audio/ui/BibleAudioMiniPlayer', () => 'BibleAudioMiniPlayer')
jest.mock('../commandPalette/GlobalCommandPalette', () => 'GlobalCommandPalette')
jest.mock('../context/TabContext', () => ({ TabContextProvider: 'TabContextProvider' }))
jest.mock('../utils/floatingMiniPlayer', () => ({ floatingMiniPlayerHeightAtom: {} }))
let mockIsWide = true
const mockReaderMounts = jest.fn()
jest.mock('../WorkspaceReader', () => {
  const ReactModule = jest.requireActual<typeof React>('react')
  return {
    WorkspaceReader: (props: { layout: string }) => {
      ReactModule.useEffect(() => mockReaderMounts(), [])
      return ReactModule.createElement('WorkspaceReader', props)
    },
    ReaderRelayoutProvider: 'ReaderRelayoutProvider',
  }
})
jest.mock('../utils/useResponsiveWorkspace', () => ({
  useResponsiveWorkspace: () => mockIsWide,
  WORKSPACE_SIDEBAR_WIDTH: 260,
  WORKSPACE_FRAME_GAP: 8,
  useWorkspaceSidebarWidth: () => 260,
  workspaceSidebarVariant: 'inset',
}))

function renderLayout() {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { documentElement: { style: { setProperty: jest.fn(), removeProperty: jest.fn() } } },
  })
  let view: ReactTestRenderer
  act(() => {
    view = create(
      <WorkspaceLayout>
        <span />
      </WorkspaceLayout>
    )
  })
  return {
    view: view!,
    cleanup: () => {
      act(() => view!.unmount())
      if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument)
      else Reflect.deleteProperty(globalThis, 'document')
    },
  }
}

function sidebarIsActive() {
  const { view, cleanup } = renderLayout()
  const active = view.root.findByType(WorkspaceSidebar).props.isContentActive
  cleanup()
  return active
}

afterEach(() => {
  mockPlatform.OS = 'web'
  mockBasePath = undefined
  mockSidebarDocked = true
  mockOverGrowingPage = false
  mockIsWide = true
  mockBookPose = false
  mockSidebarHidden = false
})

it('keeps the underlying tab active while an auxiliary panel is open', () => {
  mockPath = '/note'
  mockShowsStudy = true
  expect(sidebarIsActive()).toBe(true)
})
it('does not highlight a tab when the panel belongs to a standalone page', () => {
  mockPath = '/note'
  mockShowsStudy = false
  expect(sidebarIsActive()).toBe(false)
})

// The reader is in the tabs' route: hidden there or drawn beside it, a sheet or a page opened over it
// would show an empty screen around itself.
it('leaves the native reader to the stack, which stays on screen over the tabs', () => {
  for (const os of ['ios', 'android']) {
    for (const path of ['/', '/note', '/home']) {
      mockPlatform.OS = os
      mockPath = path
      mockBasePath = path === '/note' ? '/' : undefined
      mockShowsStudy = false
      const { view, cleanup } = renderLayout()
      expect(view.root.findAllByProps({ testID: 'workspace-reader-motion' })).toHaveLength(0)
      const stack = view.root.findByType('ReaderRelayoutProvider' as never).parent
      expect(stack?.props.style.display).toBe('flex')
      cleanup()
    }
  }
})

// Pushed again, the tabs' route would hold a second reader over the first.
it('goes back to the tabs from the native sidebar, and pushes them on the web', () => {
  mockPath = '/home'
  mockShowsStudy = false
  const selectTab = (os: string) => {
    mockPlatform.OS = os
    mockRouterPush.mockClear()
    mockRouterDismissTo.mockClear()
    const { view, cleanup } = renderLayout()
    act(() => view.root.findByType(WorkspaceSidebar).props.onSelectContent())
    cleanup()
  }
  selectTab('ios')
  expect(mockRouterDismissTo).toHaveBeenCalledWith('/')
  expect(mockRouterPush).not.toHaveBeenCalled()
  selectTab('web')
  expect(mockRouterPush).toHaveBeenCalledWith('/')
  expect(mockRouterDismissTo).not.toHaveBeenCalled()
})

// iOS would show the home as a sheet over the children's section, over the sidebar too.
it('leaves a page grown from a card before opening the home', () => {
  mockPlatform.OS = 'ios'
  mockShowsStudy = false
  const steps: string[] = []
  mockRouterDismissTo.mockImplementation((path: string) => steps.push(`dismissTo ${path}`))
  mockRouterPush.mockImplementation((path: string) => steps.push(`push ${path}`))
  const stepsFrom = (path: string, overGrowingPage: boolean, action = 'openHome') => {
    mockPath = path
    mockOverGrowingPage = overGrowingPage
    steps.length = 0
    const { view, cleanup } = renderLayout()
    act(() => view.root.findByType(WorkspaceSidebar).props[action]())
    cleanup()
    return [...steps]
  }
  expect(stepsFrom('/kids', true)).toEqual(['dismissTo /', 'push /home'])
  expect(stepsFrom('/more', false)).toEqual(['push /home'])
  // The pages of the account menu, which the sidebar pushes itself.
  expect(stepsFrom('/kids', true, 'onNavigate')).toEqual(['dismissTo /'])
  mockRouterDismissTo.mockReset()
  mockRouterPush.mockReset()
})

// The children's section opens on its own paintings, and gives the sidebar back.
it("closes the sidebar over the children's section, and shows it again after", () => {
  mockPlatform.OS = 'ios'
  mockShowsStudy = false
  mockIsWide = true
  const hiddenOn = (path: string) => {
    mockPath = path
    mockBasePath = path
    const { view, cleanup } = renderLayout()
    const hidden = view.root.findByProps({ testID: 'workspace-sidebar-motion' }).props[
      'aria-hidden'
    ]
    cleanup()
    return hidden
  }
  expect(hiddenOn('/home')).toBe(false)
  expect(hiddenOn('/kids')).toBe(true)
  expect(hiddenOn('/kids/series')).toBe(true)
  expect(hiddenOn('/home')).toBe(false)
})

// An iPhone Duo folding or unfolding crosses the wide layout's width: the reader must be moved
// between the layouts' hosts, not rebuilt.
it('keeps one native reader mounted when the layout switches between wide and compact', () => {
  mockPlatform.OS = 'ios'
  mockPath = '/'
  mockShowsStudy = false
  mockReaderMounts.mockClear()
  const { view, cleanup } = renderLayout()
  expect(view.root.findByType('WorkspaceReader' as never).props.layout).toBe('wide')
  expect(view.root.findAllByType('SharedBibleDOM' as never)).toHaveLength(1)

  mockIsWide = false
  act(() => {
    view.update(
      <WorkspaceLayout>
        <span />
      </WorkspaceLayout>
    )
  })
  expect(view.root.findByType('WorkspaceReader' as never).props.layout).toBe('compact')
  // Mounted once: React kept it across the switch.
  expect(mockReaderMounts).toHaveBeenCalledTimes(1)
  // The parked Bible page stays out of the moved reader, under every page of both layouts.
  expect(view.root.findAllByType('SharedBibleDOM' as never)).toHaveLength(1)
  cleanup()
})

// The web has no route for reading mode: the workspace's reader fills the window where it is,
// over the panel, under the buttons of ReadingModeToolbar.web.
it('fills the window with the web reader in reading mode, without a route', () => {
  mockPlatform.OS = 'web'
  mockPath = '/'
  mockBasePath = '/'
  mockShowsStudy = false
  mockBookPose = true
  mockRouterPush.mockClear()
  const { view, cleanup } = renderLayout()
  const reader = view.root.findByProps({ testID: 'workspace-reader-motion' })
  expect(reader.props.style.right).toBe(0)
  expect(reader.props.style.zIndex).toBe(1)
  expect(view.root.findAllByType('ReadingModeToolbar' as never)).toHaveLength(1)
  expect(view.root.findByProps({ testID: 'workspace-main-surface' }).props.style).toBeUndefined()
  expect(mockRouterPush).not.toHaveBeenCalled()
  cleanup()
})
it('keeps the web reader beside the panel out of reading mode', () => {
  mockPlatform.OS = 'web'
  mockPath = '/'
  mockBasePath = '/'
  mockShowsStudy = false
  const { view, cleanup } = renderLayout()
  expect(view.root.findByProps({ testID: 'workspace-reader-motion' }).props.style.right).toBe(500)
  expect(view.root.findAllByType('ReadingModeToolbar' as never)).toHaveLength(0)
  cleanup()
})

// Side by side, each surface is a tile on the canvas: the frame around them all stops showing.
it('drops the frame for tiles when tabs stand side by side, and keeps it for a page', () => {
  mockPlatform.OS = 'web'
  mockPath = '/'
  mockBasePath = '/'
  mockShowsStudy = true
  mockSideBySide = true
  mockTabColumns = [{}, {}]
  const frame = () => {
    const { view, cleanup } = renderLayout()
    const { className } = view.root.findByProps({ testID: 'workspace-main-surface' }).props
    const { right } = view.root.findByProps({ testID: 'workspace-reader-motion' }).props.style
    cleanup()
    return { hidden: className.includes('border-transparent'), right }
  }
  // The gap shows between the last tab and the panel too.
  expect(frame()).toEqual({ hidden: true, right: 508 })
  mockShowsStudy = false
  expect(frame().hidden).toBe(true)
  mockPath = '/home'
  mockBasePath = '/home'
  expect(frame().hidden).toBe(false)
  mockSideBySide = false
  mockTabColumns = null
})

// The meditation has its own music button: the small player would cover its controls.
it('shows no small player over a meditation, and leaves its music out of the sidebar', () => {
  mockShowsStudy = false
  mockSidebarHidden = true
  const players = () => {
    const { view, cleanup } = renderLayout()
    const result = {
      floating: view.root.findAllByType('BibleAudioMiniPlayer' as never).length,
      hideMusic: view.root.findByType(WorkspaceSidebar).props.hideMusic,
    }
    cleanup()
    return result
  }
  mockPath = '/home'
  expect(players()).toEqual({ floating: 1, hideMusic: false })
  mockPath = '/daily-story'
  expect(players()).toEqual({ floating: 0, hideMusic: true })
  // A Strong word opened from it, in a sheet or the panel.
  mockPath = '/strong'
  mockBasePath = '/daily-story'
  expect(players()).toEqual({ floating: 0, hideMusic: true })
})

// TouchableOpacity drops the `pointerEvents` prop, and Android gives touches to an invisible view: the
// backdrop blocked every tablet held upright (28.5.2).
it('lets the touches through the backdrop of a closed sidebar', () => {
  mockPlatform.OS = 'android'
  mockPath = '/'
  mockSidebarDocked = false
  const { view, cleanup } = renderLayout()
  const backdrop = view.root.findByProps({ testID: 'workspace-sidebar-backdrop' })
  expect(backdrop.props.style).toMatchObject({ opacity: 0, pointerEvents: 'none' })
  cleanup()
})
