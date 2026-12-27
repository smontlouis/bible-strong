import React from 'react'
import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import { SHEET_ROUTES } from '../sheetPresentation'
import { useWorkspaceRoutePanel } from '../useWorkspaceRoutePanel'

let mockWidth = 1440
let mockPlatform = 'web'
let mockSegments = ['(explore)', 'note']
let mockRoutes: { name: string; state?: { index: number; routes: { name: string }[] } }[] = [
  { name: 'index' },
  { name: '(explore)' },
]
jest.mock('~features/app-switcher/IncomingLinkGate', () => ({
  incomingLinkPendingAtom: jest.requireActual('jotai').atom(false),
}))
jest.mock('expo-router/build/react-navigation/core/NavigationContext', () => ({}))
jest.mock('expo-router/build/react-navigation/core/NavigationProvider', () => ({}))
jest.mock('react-native', () => ({
  Platform: {
    get OS() {
      return mockPlatform
    },
  },
  useWindowDimensions: () => ({ width: mockWidth }),
}))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('expo-router', () => ({
  useSegments: () => mockSegments,
  useRootNavigationState: () => ({
    index: 0,
    routes: [
      {
        name: '__root',
        state: { key: 'workspace-stack', index: mockRoutes.length - 1, routes: mockRoutes },
      },
    ],
  }),
}))

function readPanel() {
  let result: ReturnType<typeof useWorkspaceRoutePanel> | undefined
  function Probe() {
    result = useWorkspaceRoutePanel()
    return null
  }
  let renderer: ReactTestRenderer
  act(() => {
    renderer = create(<Probe />)
  })
  act(() => renderer!.unmount())
  return result
}

beforeAll(() => {
  ;(
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true
})

beforeEach(() => {
  mockWidth = 1440
  mockPlatform = 'web'
  mockSegments = ['(explore)', 'note']
  mockRoutes = [{ name: 'index' }, { name: '(explore)' }]
})
it('keeps the study surface behind a wide web form sheet', () => {
  expect(readPanel()).toEqual(
    expect.objectContaining({ enabled: true, open: true, showsStudy: true })
  )
})
it('preserves an ordinary page behind the panel', () => {
  mockRoutes = [{ name: 'index' }, { name: 'more' }, { name: '(explore)' }]
  expect(readPanel()?.showsStudy).toBe(false)
})
it('uses pages below the breakpoint', () => {
  mockWidth = 767
  expect(readPanel()).toEqual(
    expect.objectContaining({ enabled: false, open: false, showsStudy: false })
  )
})
it('does not change native presentations', () => {
  mockPlatform = 'ios'
  expect(readPanel()?.enabled).toBe(false)
})
it('tells when iOS would make a sheet of the next page, over a page grown from a card', () => {
  mockRoutes = [{ name: 'index' }, { name: 'home' }, { name: 'kids' }, { name: 'person' }]
  mockPlatform = 'ios'
  expect(readPanel()?.overGrowingPage).toBe(true)
  mockPlatform = 'android'
  expect(readPanel()?.overGrowingPage).toBe(false)
  mockPlatform = 'ios'
  mockRoutes = [{ name: 'index' }, { name: 'home' }]
  expect(readPanel()?.overGrowingPage).toBe(false)
})
it('does not reserve a panel for normal navigation', () => {
  mockSegments = ['more']
  expect(readPanel()?.open).toBe(false)
})
it('provides the study surface for a direct form sheet URL', () => {
  mockRoutes = [{ name: '(explore)' }]
  expect(readPanel()?.showsStudy).toBe(true)
})

it('uses 45 percent without a docked sidebar at intermediate widths', () => {
  mockWidth = 1000
  expect(readPanel()?.panelWidth).toBe(450)
  expect(readPanel()?.open).toBe(true)
})
it('caps the panel at 500 pixels', () => {
  mockWidth = 1800
  expect(readPanel()?.panelWidth).toBe(500)
})

it('closes every consecutive panel route back to its originating page', () => {
  mockRoutes = [
    { name: 'index' },
    { name: 'more' },
    { name: '(explore)' },
    { name: 'strong' },
    { name: '(explore)' },
  ]
  expect(readPanel()?.closeTarget).toEqual({ key: 'workspace-stack', count: 3 })
})
it('falls back to the workspace for a directly opened panel', () => {
  mockRoutes = [{ name: '(explore)' }]
  expect(readPanel()?.closeTarget).toBeUndefined()
})
it('names the page that stays under native sheets', () => {
  mockPlatform = 'ios'
  mockRoutes = [{ name: 'index' }, { name: 'strong' }, { name: '(explore)' }]
  expect(readPanel()?.basePath).toBe('/')
  mockRoutes = [{ name: 'index' }, { name: 'home' }, { name: 'strong' }]
  expect(readPanel()?.basePath).toBe('/home')
  mockRoutes = [{ name: 'index' }, { name: 'home' }]
  expect(readPanel()?.basePath).toBeUndefined()
})
it("names the children's story that stays under a native sheet", () => {
  mockPlatform = 'ios'
  const kids = (...pages: string[]) => ({
    name: 'kids',
    state: { index: pages.length - 1, routes: pages.map(name => ({ name })) },
  })
  mockRoutes = [{ name: 'index' }, kids('index', 'series', 'read'), { name: 'strong' }]
  expect(readPanel()?.basePath).toBe('/kids/read')
  mockRoutes = [{ name: 'index' }, kids('index'), { name: 'strong' }]
  expect(readPanel()?.basePath).toBe('/kids')
})
// Without a base page, the tab leaves the screen and only the empty index shows, white, around the sheet.
it('keeps the page under every native sheet, and under the pages opened over one', () => {
  mockPlatform = 'ios'
  for (const sheet of SHEET_ROUTES) {
    mockRoutes = [{ name: 'index' }, { name: sheet }]
    expect(readPanel()?.basePath).toBe('/')
    mockRoutes = [{ name: 'index' }, { name: sheet }, { name: 'strobi' }]
    expect(readPanel()?.basePath).toBe('/')
    mockRoutes = [{ name: 'index' }, { name: 'home' }, { name: sheet }, { name: 'login' }]
    expect(readPanel()?.basePath).toBe('/home')
  }
})
it('leaves the assistant a page of its own on Android', () => {
  mockPlatform = 'android'
  mockRoutes = [{ name: 'index' }, { name: 'study-assistant' }]
  expect(readPanel()?.basePath).toBeUndefined()
})
it('floats the native sidebar over the page when the page would be too narrow beside it', () => {
  mockPlatform = 'ios'
  mockSegments = ['index']
  mockRoutes = [{ name: 'index' }]
  // An iPhone Duo open in portrait.
  mockWidth = 669
  expect(readPanel()?.sidebarDocked).toBe(false)
  // Open in landscape.
  mockWidth = 951
  expect(readPanel()?.sidebarDocked).toBe(true)
})
