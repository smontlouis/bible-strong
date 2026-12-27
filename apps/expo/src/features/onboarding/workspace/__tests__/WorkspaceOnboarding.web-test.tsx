/** @jest-environment jsdom */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Provider, createStore } from 'jotai'

import WorkspaceOnboarding from '../WorkspaceOnboarding.web'

let mockPathname = '/'
let mockIncomingLink: string | undefined

jest.mock('motion/react', () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
}))
jest.mock('expo-router', () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ push: jest.fn() }),
}))
jest.mock('react-redux', () => ({
  useStore: () => ({
    getState: () => ({ user: { id: '', bible: { changelog: {}, highlights: {} } } }),
  }),
}))
jest.mock('~features/app-switcher/IncomingLinkGate', () => ({
  getIncomingLinkAtLoad: () => mockIncomingLink,
}))
jest.mock('~features/app-switcher/utils/useResponsiveWorkspace', () => ({
  useResponsiveWorkspace: () => true,
}))
jest.mock('~features/app-switcher/workspaceRoutes', () => ({
  getWorkspacePageForPath: () => undefined,
}))
jest.mock('~features/onboarding/AbelOnboarding', () => () => null)
jest.mock('~features/onboarding/atom', () => {
  const { atom } = jest.requireActual('jotai/vanilla')
  return {
    isOnboardingCompletedAtom: atom(false),
    onboardingFinishedAtom: atom(false),
    strobiTrialRequestedAtom: atom(false),
  }
})
jest.mock('~helpers/runtimeConfig', () => ({ isOnboardingForced: false }))
jest.mock('../tourStatus', () => ({
  workspaceTourStatusAtom: jest.requireActual('jotai/vanilla').atom('pending'),
}))
jest.mock('../trackOnboarding', () => ({ trackOnboarding: jest.fn() }))
jest.mock('../WorkspaceStory.web', () => () => 'story')
jest.mock('../WorkspaceTour.web', () => ({
  WorkspaceInviteCard: () => 'invite',
  WorkspaceTourCard: () => 'tour',
}))
jest.mock('../workspace-onboarding.css', () => ({}), { virtual: true })

describe('WorkspaceOnboarding on a first visit', () => {
  let container: HTMLDivElement
  let root: Root
  let store: ReturnType<typeof createStore>

  const show = (pathname: string) => {
    mockPathname = pathname
    act(() =>
      root.render(
        <Provider store={store}>
          <WorkspaceOnboarding />
        </Provider>
      )
    )
    return container.textContent
  }

  beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    mockIncomingLink = undefined
    store = createStore()
    container = document.createElement('div')
    root = createRoot(container)
  })
  afterEach(() => act(() => root.unmount()))

  it('plays the story over the home page', () => {
    expect(show('/')).toBe('story')
  })

  it('offers it to a reader who came by a shared link', () => {
    mockIncomingLink = '/bible/jean/3/16'
    expect(show('/')).toBe('invite')
  })

  it("puts nothing before a children's story, and offers it once the reader leaves them", () => {
    expect(show('/kids/read')).toBe('')
    expect(show('/kids')).toBe('')
    expect(show('/')).toBe('invite')
  })
})
