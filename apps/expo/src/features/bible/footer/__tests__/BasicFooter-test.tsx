import React from 'react'
import { act, create } from 'react-test-renderer'
import BasicFooter from '../BasicFooter'
jest.mock('~helpers/useBookPose', () => ({
  useBookPose: () => false,
  useReaderBookPose: () => false,
}))
jest.mock('~features/bible-audio/ui/MusicButton', () => ({
  __esModule: true,
  default: () => null,
  MUSIC_BUTTON_SIZE: 44,
}))
jest.mock('~themes/ThemeProvider', () => ({
  useTheme: () => jest.requireActual('../../../../../test/themeFixture').themeFixture,
}))

jest.mock('~features/app-switcher/utils/useResponsiveWorkspace', () => ({
  useResponsiveWorkspace: () => false,
}))

jest.mock('jotai/react', () => ({ useAtomValue: () => false }))
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
}))
jest.mock(
  'src/state/app',
  () => ({
    isBibleOverlayOpenAtom: {},
    isFullScreenBibleAtom: {},
  }),
  { virtual: true }
)
jest.mock('~features/app-switcher/context/TabContext', () => ({
  useBottomBarHeightInTab: () => ({ bottomBarHeight: 0, miniPlayerHeight: 0 }),
}))
jest.mock('~common/ui/Box', () => {
  const ReactModule = jest.requireActual<typeof React>('react')
  const host = (name: string) =>
    function Host({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) {
      return ReactModule.createElement(name, props, children)
    }

  return {
    __esModule: true,
    default: host('Box'),
    AnimatedBox: host('AnimatedBox'),
    AnimatedHStack: host('AnimatedHStack'),
    AnimatedTouchableBox: host('AnimatedTouchableBox'),
    TouchableBox: host('TouchableBox'),
  }
})
jest.mock('~common/ui/Icon', () => ({ FeatherIcon: () => null }))
jest.mock('react-native-reanimated', () => ({
  LayoutAnimationConfig: ({ children }: React.PropsWithChildren) => children,
}))
jest.mock('~common/ui/motion', () => ({ colorTransition: {}, popIn: undefined }))
jest.mock('../AudioButton', () => () => null)

let mockFooterAudio: boolean | undefined
jest.mock('react-redux', () => ({
  useSelector: (selector: (state: unknown) => unknown) =>
    selector({ user: { bible: { settings: { footerAudio: mockFooterAudio } } } }),
}))
jest.mock('~redux/modules/user', () => ({
  isFooterAudioEnabled: (value?: boolean) => value !== false,
}))

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

describe('BasicFooter accessibility', () => {
  beforeAll(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  })

  it('labels chapter and playback controls and disables unavailable navigation', () => {
    let renderer: ReturnType<typeof create>

    act(() => {
      renderer = create(
        <BasicFooter
          onPlay={jest.fn()}
          onNextChapter={jest.fn()}
          isPlaying={false}
          hasError={false}
        />
      )
    })

    const previous = renderer!.root.findByProps({
      accessibilityLabel: 'accessibility.previousChapter',
    })
    const next = renderer!.root.findByProps({
      accessibilityLabel: 'accessibility.nextChapter',
    })
    const play = renderer!.root.findByProps({ accessibilityLabel: 'accessibility.playAudio' })

    expect(previous.props.accessibilityRole).toBe('button')
    expect(previous.props.accessibilityState).toEqual({ disabled: true })
    expect(next.props.accessibilityRole).toBe('button')
    expect(next.props.accessibilityState).toEqual({ disabled: false })
    expect(play.props.accessibilityRole).toBe('button')
  })

  it('hides the play and music block when the reader turned it off, keeping the chapter arrows', () => {
    mockFooterAudio = false
    let renderer: ReturnType<typeof create>

    act(() => {
      renderer = create(
        <BasicFooter
          onPlay={jest.fn()}
          onNextChapter={jest.fn()}
          isPlaying={false}
          hasError={false}
        />
      )
    })

    expect(
      renderer!.root.findAllByProps({ accessibilityLabel: 'accessibility.playAudio' })
    ).toHaveLength(0)
    expect(
      renderer!.root.findAllByProps({ accessibilityLabel: 'accessibility.nextChapter' })
    ).not.toHaveLength(0)
    mockFooterAudio = undefined
  })
})
