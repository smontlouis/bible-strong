import { useEffect } from 'react'
import { act, create } from 'react-test-renderer'

import { KidsSheetProvider, useKidsSheet } from '../KidsSheet'

let mockFocused = true
const mockBack: { handlers: (() => boolean)[] } = { handlers: [] }

jest.mock('expo-router', () => ({
  useNavigation: () => ({ isFocused: () => mockFocused }),
}))
jest.mock('~helpers/analytics', () => ({ trackAnalyticsEvent: jest.fn() }))
jest.mock('~helpers/hardwareBackPress', () => ({
  subscribeToHardwareBackPress: (handler: () => boolean) => {
    mockBack.handlers.push(handler)
    return () => {
      mockBack.handlers = mockBack.handlers.filter(known => known !== handler)
    }
  },
}))
jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
  Pressable: 'Pressable',
  View: 'View',
}))
jest.mock('react-native-gesture-handler', () => ({
  Gesture: {},
  GestureDetector: () => null,
  ScrollView: 'ScrollView',
}))
jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: 'View' } }))
jest.mock('react-native-worklets', () => ({ scheduleOnRN: jest.fn() }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }))
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
jest.mock('~helpers/languageUtils', () => ({ LANGUAGE_NAMES: {} }))
jest.mock('~state/resourcesLanguage', () => ({ useKidsLanguage: () => ['fr'] }))
jest.mock('../kidsTheme', () => ({ KIDS: {} }))
jest.mock('../KidsUi', () => ({ RoundButton: () => null }))
jest.mock('../sheets/LanguageSheet', () => () => null)
jest.mock('../sheets/PeriodsSheet', () => () => null)
jest.mock('../sheets/PersonSheet', () => () => null)
jest.mock('../sheets/ReadingSheet', () => () => null)

const Opener = ({ opens }: { opens: boolean }) => {
  const { open } = useKidsSheet()
  useEffect(() => {
    if (opens) open({ type: 'reading', sensitive: false })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opens])
  return null
}

const show = (opens: boolean) =>
  act(() => {
    create(
      <KidsSheetProvider onCover={() => {}}>
        <Opener opens={opens} />
      </KidsSheetProvider>
    )
  })

describe("Android's back over the section's sheet", () => {
  beforeEach(() => {
    mockFocused = true
    mockBack.handlers = []
  })

  it('leaves the page its own back when no sheet is open', () => {
    show(false)
    expect(mockBack.handlers).toHaveLength(0)
  })

  it('goes to the sheet first, then to a page of the app opened over it', () => {
    show(true)
    expect(mockBack.handlers).toHaveLength(1)
    let taken: boolean | undefined
    act(() => {
      taken = mockBack.handlers[0]()
    })
    expect(taken).toBe(true)
    mockFocused = false
    expect(mockBack.handlers[0]()).toBe(false)
  })
})
