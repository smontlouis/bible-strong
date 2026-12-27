import { useTranslation } from 'react-i18next'
import { StyleSheet } from 'react-native'
import { ScreenStack, ScreenStackItem } from 'react-native-screens'

import type { KidsNativeBarProps } from './KidsNativeBar'
import { useKidsReading } from './kidsReading'

export const HAS_NATIVE_BAR = true

/**
 * A story's buttons in a native header, as in reading mode: iOS places them itself, in the status
 * bar's column on an iPhone Duo held open. The story has a small native stack of its own, of one
 * screen, so the header belongs to the page and grows with it out of the picture tapped. The
 * header goes away whole with its buttons: an empty one would keep the taps on the picture.
 */
const KidsNativeBar = ({ shown, onClose, onReading, children }: KidsNativeBarProps) => {
  const { t } = useTranslation()
  const { settings, tone } = useKidsReading()
  return (
    <ScreenStack
      style={{ flex: 1, backgroundColor: tone.paper }}
      nativeContainerStyle={{ backgroundColor: tone.paper }}
    >
      <ScreenStackItem
        screenId="kids-story"
        stackPresentation="push"
        activityState={2}
        gestureEnabled={false}
        style={StyleSheet.absoluteFill}
        // Nothing blurs the picture under the buttons.
        scrollEdgeEffects={{ top: 'hidden', bottom: 'hidden', left: 'hidden', right: 'hidden' }}
        headerConfig={{
          hidden: !shown,
          title: '',
          translucent: true,
          backgroundColor: 'transparent',
          hideShadow: true,
          hideBackButton: true,
          color: tone.ink,
          experimental_userInterfaceStyle: settings.tone === 'night' ? 'dark' : 'light',
          headerLeftBarButtonItems: [
            {
              type: 'button',
              icon: { type: 'sfSymbol', name: 'xmark' },
              accessibilityLabel: t('kids.close'),
              onPress: onClose,
            },
          ],
          headerRightBarButtonItems: [
            {
              type: 'button',
              icon: { type: 'sfSymbol', name: 'textformat.size' },
              accessibilityLabel: t('kids.reading.title'),
              onPress: onReading,
            },
          ],
        }}
      >
        {children}
      </ScreenStackItem>
    </ScreenStack>
  )
}

export default KidsNativeBar
