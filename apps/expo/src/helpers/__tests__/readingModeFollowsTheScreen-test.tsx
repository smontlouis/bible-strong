import { createStore, Provider } from 'jotai'
import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import { readingModeAtom } from '~state/readingMode'
import { useReadingModeFollowsTheScreen } from '../useBookPose'

let mockStatus = 'fullyOpen'
jest.mock('expo-hinge', () => ({ useHinge: () => ({ status: mockStatus }) }))
jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  useWindowDimensions: () => ({ width: 951, height: 669 }),
}))
jest.mock('~features/app-switcher/utils/useResponsiveWorkspace', () => ({
  isResponsiveWorkspace: () => true,
}))
jest.mock('~state/readingMode', () => ({
  readingModeAtom: jest.requireActual('jotai').atom(false),
  readingScreenOpenAtom: jest.requireActual('jotai').atom(false),
}))

const Screen = ({ story }: { story: boolean }) => {
  useReadingModeFollowsTheScreen(story)
  return null
}

describe('folding the phone like a book', () => {
  const store = createStore()
  let screen: ReactTestRenderer
  const show = (status: string, story: boolean) => {
    mockStatus = status
    const page = (
      <Provider store={store}>
        <Screen key="screen" story={story} />
      </Provider>
    )
    act(() => {
      if (screen) screen.update(page)
      else screen = create(page)
    })
    return store.get(readingModeAtom)
  }

  it('opens the Bible, but never over a story nor on leaving it', () => {
    expect(show('fullyOpen', false)).toBe(false)
    expect(show('partiallyOpen', false)).toBe(true)
    expect(show('fullyOpen', false)).toBe(false)
    expect(show('fullyOpen', true)).toBe(false)
    expect(show('partiallyOpen', true)).toBe(false)
    expect(show('partiallyOpen', false)).toBe(false)
    expect(show('fullyOpen', false)).toBe(false)
    expect(show('partiallyOpen', false)).toBe(true)
  })
})
