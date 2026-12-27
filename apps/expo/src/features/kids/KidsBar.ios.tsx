import { Button, Host, Image } from '@expo/ui/swift-ui'
import {
  accessibilityLabel,
  buttonStyle,
  contentShape,
  frame,
  glassEffect,
  shapes,
} from '@expo/ui/swift-ui/modifiers'
import { Platform, StyleSheet, View } from 'react-native'
import { type HeaderBarButtonItem, ScreenStack, ScreenStackItem } from 'react-native-screens'

import KidsBarRow, { type KidsBarButton, type KidsBarProps } from './KidsBarRow'
import { PAGE_TONES, type PageTone } from './kidsReading'
import { useKidsHeader } from './useKidsHeader'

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
} as const satisfies Record<KidsBarButton['icon'], string>

const barItems = (button?: KidsBarButton): HeaderBarButtonItem[] =>
  button
    ? [
        {
          type: 'button',
          icon: { type: 'sfSymbol', name: SYMBOLS[button.icon] },
          accessibilityLabel: button.label,
          onPress: button.onPress,
        },
      ]
    : []

/** The size of the header's own buttons. */
const GLASS_BUTTON = 48

/** One of the system's glass buttons, for the pose where the header would hang too low. */
const GlassButton = ({ icon, label, onPress, tone }: KidsBarButton & { tone: PageTone }) => (
  <Host
    // The safe area of the window would push the button down in its own frame.
    ignoreSafeArea="all"
    colorScheme={tone === PAGE_TONES.night ? 'dark' : 'light'}
    style={{ width: GLASS_BUTTON, height: GLASS_BUTTON }}
  >
    <Button onPress={onPress} modifiers={[buttonStyle('plain'), accessibilityLabel(label)]}>
      <Image
        systemName={SYMBOLS[icon]}
        size={18}
        color={tone.ink}
        modifiers={[
          frame({ width: GLASS_BUTTON, height: GLASS_BUTTON }),
          contentShape(shapes.circle()),
          glassEffect({ glass: { variant: 'regular', interactive: true }, shape: 'circle' }),
        ]}
      />
    </Button>
  </Host>
)

/**
 * A page of the section under a native header, as in reading mode: iOS places the buttons itself,
 * in the status bar's column on an iPhone Duo held open. Each page has a small native stack of its
 * own, of one screen, so the header belongs to it and grows with it out of the picture tapped. The
 * header goes away whole with its buttons: an empty one would keep the taps on the page.
 *
 * On a Duo open and upright, the header of such an inner stack stays under the status bar, where
 * the app's rows rise beside it: the row draws the same buttons there, and the header stays away.
 */
const KidsBar = ({ children, tone = PAGE_TONES.cream, ...row }: KidsBarProps) => {
  const { shown = true, left, right, center } = row
  const { raised } = useKidsHeader()
  return (
    <View style={{ flex: 1 }}>
      <ScreenStack
        style={{ flex: 1, backgroundColor: tone.paper }}
        nativeContainerStyle={{ backgroundColor: tone.paper }}
      >
        <ScreenStackItem
          screenId="kids-page"
          stackPresentation="push"
          activityState={2}
          gestureEnabled={false}
          style={StyleSheet.absoluteFill}
          unstable_safeAreaEdges={{ top: false }}
          // Nothing blurs the page under the buttons.
          scrollEdgeEffects={{ top: 'hidden', bottom: 'hidden', left: 'hidden', right: 'hidden' }}
          headerConfig={{
            hidden: !shown || raised,
            title: '',
            translucent: !STILL,
            backgroundColor: 'transparent',
            hideShadow: true,
            hideBackButton: true,
            color: tone.ink,
            experimental_userInterfaceStyle: tone === PAGE_TONES.night ? 'dark' : 'light',
            headerLeftBarButtonItems: barItems(left),
            headerRightBarButtonItems: barItems(right),
          }}
        >
          {children}
        </ScreenStackItem>
      </ScreenStack>
      {/* Over the native header, which would keep the taps meant for it. */}
      {(raised ? shown : center) && (
        <KidsBarRow
          {...row}
          // Glass drawn under a fading view can stay blank: this row comes and goes at once.
          shown={raised || shown}
          buttonSize={GLASS_BUTTON}
          renderButton={button => raised && <GlassButton {...button} tone={tone} />}
        />
      )}
    </View>
  )
}

export default KidsBar
