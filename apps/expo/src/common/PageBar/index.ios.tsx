import { Button, Host, Image, Menu, Toggle } from '@expo/ui/swift-ui'
import {
  accessibilityLabel,
  buttonStyle,
  contentShape,
  frame,
  glassEffect,
  shapes,
} from '@expo/ui/swift-ui/modifiers'
import { useEffect, useState } from 'react'
import { Platform, StyleSheet, View } from 'react-native'
import { useAnimatedReaction } from 'react-native-reanimated'
import { type ScreenInterpolationProps, useScreenAnimation } from 'react-native-screen-transitions'
import {
  type HeaderBarButtonItem,
  type HeaderBarButtonItemWithMenu,
  ScreenStack,
  ScreenStackItem,
} from 'react-native-screens'
import { scheduleOnRN } from 'react-native-worklets'

import LanguageFlag from '~features/bible/LanguageFlag'

import { FLAG_IMAGES, FLAG_SIZE } from './flagImages'
import PageBarRow, {
  buttonsOf,
  type PageBarButton,
  type PageBarIcon,
  type PageBarProps,
  type PageBarTone,
} from './PageBarRow'
import { usePageBarRoom } from './usePageBarRoom'

/**
 * From iOS 27 a translucent header shrinks as the page scrolls, and its buttons could go. One that
 * is not keeps still, and the page runs under it all the same once its top inset is refused.
 */
const STILL = parseInt(String(Platform.Version), 10) >= 27

const SYMBOLS = {
  back: 'chevron.backward',
  close: 'xmark',
  search: 'magnifyingglass',
  letters: 'textformat.size',
  language: 'globe',
  music: 'music.note',
  share: 'square.and.arrow.up',
  page: 'doc.plaintext',
  path: 'point.topleft.down.curvedto.point.bottomright.up',
  list: 'list.bullet',
} as const satisfies Record<PageBarIcon, string>

const barItems = (buttons: PageBarProps['right']) =>
  buttonsOf(buttons).map(({ icon, flag, label, choices, onPress }): HeaderBarButtonItem => {
    const shared: Pick<HeaderBarButtonItemWithMenu, 'icon' | 'accessibilityLabel'> = {
      icon: flag
        ? { type: 'imageSource', imageSource: FLAG_IMAGES[flag] }
        : { type: 'sfSymbol', name: SYMBOLS[icon] },
      accessibilityLabel: label,
    }
    if (!choices) return { ...shared, type: 'button', onPress }
    return {
      ...shared,
      type: 'menu',
      menu: {
        singleSelection: true,
        items: choices.map(choice => ({
          type: 'action',
          title: choice.label,
          icon: { type: 'sfSymbol', name: SYMBOLS[choice.icon] },
          state: choice.selected ? 'on' : 'off',
          onPress: choice.onSelect,
        })),
      },
    }
  })

/** The longest a page takes to open: past that its bar comes whatever the transition says. */
const OPENING_LIMIT = 1200

// On its own: the React Compiler would lift it out of the worklet that calls it, as a plain function.
const hasLanded = (screen: ScreenInterpolationProps | null) => {
  'worklet'
  return screen !== null && screen.current.progress >= 1 && !screen.current.animating
}

/**
 * Whether the page has finished growing out of what was tapped. iOS chooses where a bar goes when
 * it comes: beside the page, in the column of an iPhone Duo's clock, only if the page reaches the
 * edge of the screen. A bar shown while the page still grows would stay at the top.
 */
const useOpened = (nested: boolean) => {
  const [opened, setOpened] = useState(false)
  const page = useScreenAnimation()
  // The section the page belongs to grows too, when it is what was opened. It is not known yet
  // while the first page mounts: that is no answer.
  const section = useScreenAnimation({ depth: -1 })
  useAnimatedReaction(
    () => hasLanded(page.get()) && (!nested || hasLanded(section.get())),
    still => {
      if (still) scheduleOnRN(setOpened, true)
    }
  )
  useEffect(() => {
    const timer = setTimeout(() => setOpened(true), OPENING_LIMIT)
    return () => clearTimeout(timer)
  }, [])
  return opened
}

/** The size of the header's own buttons. */
const GLASS_BUTTON = 48

/** One of the system's glass buttons, for the pose where the header would hang too low. */
const GlassButton = ({
  icon,
  flag,
  label,
  choices,
  onPress,
  tone,
}: PageBarButton & { tone: PageBarTone }) => {
  const modifiers = [buttonStyle('plain'), accessibilityLabel(label)]
  const face = (
    <Image
      systemName={SYMBOLS[icon]}
      size={18}
      color={flag ? 'transparent' : tone.ink}
      modifiers={[
        frame({ width: GLASS_BUTTON, height: GLASS_BUTTON }),
        contentShape(shapes.circle()),
        glassEffect({ glass: { variant: 'regular', interactive: true }, shape: 'circle' }),
      ]}
    />
  )
  return (
    <View>
      <Host
        // The safe area of the window would push the button down in its own frame.
        ignoreSafeArea="all"
        colorScheme={tone.dark ? 'dark' : 'light'}
        style={{ width: GLASS_BUTTON, height: GLASS_BUTTON }}
      >
        {choices ? (
          <Menu label={face} modifiers={modifiers}>
            {choices.map(choice => (
              <Toggle
                key={choice.icon}
                label={choice.label}
                systemImage={SYMBOLS[choice.icon]}
                isOn={choice.selected}
                onIsOnChange={choice.onSelect}
              />
            ))}
          </Menu>
        ) : (
          <Button onPress={onPress} modifiers={modifiers}>
            {face}
          </Button>
        )}
      </Host>
      {flag && (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}
        >
          <LanguageFlag language={flag} size={FLAG_SIZE} />
        </View>
      )}
    </View>
  )
}

/**
 * A page read full screen under a native header, as in reading mode: iOS places the buttons itself,
 * in the status bar's column on an iPhone Duo held open. Each page has a small native stack of its
 * own, of one screen, so the header belongs to it: it comes once the page has grown, and goes back
 * with it. The header goes away whole with its buttons: an empty one would keep the taps on the page.
 *
 * On a Duo open and upright, the header of such an inner stack stays under the status bar, where
 * the app's rows rise beside it: the row draws the same buttons there, and the header stays away.
 */
const PageBar = ({ children, tone, nested = false, ...row }: PageBarProps) => {
  const { shown = true, left, right, center } = row
  const { raised } = usePageBarRoom()
  const opened = useOpened(nested)
  return (
    <View style={{ flex: 1 }}>
      <ScreenStack
        style={{ flex: 1, backgroundColor: tone.paper }}
        nativeContainerStyle={{ backgroundColor: tone.paper }}
      >
        <ScreenStackItem
          screenId="page"
          stackPresentation="push"
          activityState={2}
          gestureEnabled={false}
          style={StyleSheet.absoluteFill}
          unstable_safeAreaEdges={{ top: false }}
          // Nothing blurs the page under the buttons.
          scrollEdgeEffects={{ top: 'hidden', bottom: 'hidden', left: 'hidden', right: 'hidden' }}
          headerConfig={{
            hidden: !shown || !opened || raised,
            title: '',
            translucent: !STILL,
            backgroundColor: 'transparent',
            hideShadow: true,
            hideBackButton: true,
            color: tone.ink,
            experimental_userInterfaceStyle: tone.dark ? 'dark' : 'light',
            headerLeftBarButtonItems: barItems(left),
            headerRightBarButtonItems: barItems(right),
          }}
        >
          {children}
        </ScreenStackItem>
      </ScreenStack>
      {/* Over the native header, which would keep the taps meant for it. */}
      {(center || raised) && (
        <PageBarRow
          {...row}
          fades={!raised}
          buttonSize={GLASS_BUTTON}
          renderButton={button => raised && <GlassButton {...button} tone={tone} />}
        />
      )}
    </View>
  )
}

export default PageBar
