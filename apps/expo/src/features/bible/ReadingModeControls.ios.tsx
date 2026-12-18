import { Button, GlassEffectContainer, Host, Image, VStack } from '@expo/ui/swift-ui'
import {
  accessibilityLabel,
  buttonBorderShape,
  buttonStyle,
  contentShape,
  controlSize,
  frame,
  glassEffect,
  padding,
  shapes,
} from '@expo/ui/swift-ui/modifiers'
import { useAtomValue, useSetAtom } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import { Platform } from 'react-native'
import { FadeIn, FadeOut } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDispatch } from 'react-redux'
import type { SFSymbol } from 'sf-symbols-typescript'
import { AnimatedBox } from '~common/ui/Box'
import useCurrentThemeSelector from '~helpers/useCurrentThemeSelector'
import { setReadingModeSettings } from '~redux/modules/user'
import { readingModeAtom, readingModeRoomAtom } from '~state/readingMode'
import ReadingModeRoundControls from './ReadingModeRoundControls'

// Liquid Glass came with iOS 26; before it, the round buttons drawn by React Native.
const hasLiquidGlass = Number.parseInt(String(Platform.Version), 10) >= 26

// A status bar this wide on a side is a column (an iPhone Duo held open): the buttons go in it.
const STATUS_COLUMN_MIN = 60
// Its time and Wi-Fi ring, at the column's top (measured on the iPhone Duo simulator).
const STATUS_COLUMN_CLOCK = 100
const BUTTON = 52

const ColumnButton = ({
  symbol,
  label,
  onPress,
}: {
  symbol: SFSymbol
  label: string
  onPress: () => void
}) => (
  <Button onPress={onPress} modifiers={[buttonStyle('plain'), accessibilityLabel(label)]}>
    <Image
      systemName={symbol}
      size={20}
      modifiers={[frame({ width: BUTTON, height: BUTTON }), contentShape(shapes.rectangle())]}
    />
  </Button>
)

/**
 * Reading mode's buttons as in Books, shown by a tap with the status bar and gone at the next tap
 * or as the page turns: the cross to leave alone at the top right, under the status bar, and a
 * column of glass on the right edge with zen (the text alone) and the page's settings.
 */
export default function ReadingModeControls(props: {
  shown: boolean
  zen: boolean
  onOpenSettings: () => void
}) {
  const { shown, zen, onOpenSettings } = props
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const dispatch = useDispatch()
  const setReadingMode = useSetAtom(readingModeAtom)
  const { colorScheme } = useCurrentThemeSelector()
  const room = useAtomValue(readingModeRoomAtom)
  if (!hasLiquidGlass) return <ReadingModeRoundControls {...props} />
  if (!shown) return null
  // In the status bar's column, under its clock, like the header an iPhone Duo puts there; else at
  // the right edge, below the status bar, as in Books.
  const inColumn = room.right >= STATUS_COLUMN_MIN
  const right = inColumn ? (room.right - BUTTON) / 2 : Math.max(16, insets.right + 8)
  const crossTop = inColumn ? STATUS_COLUMN_CLOCK + 6 : Math.max(insets.top, 24) + 8
  return (
    <AnimatedBox
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(160)}
      className="absolute inset-0"
      pointerEvents="box-none"
    >
      <Host
        matchContents
        colorScheme={colorScheme}
        style={{ position: 'absolute', top: crossTop, right }}
      >
        <Button
          onPress={() => setReadingMode(false)}
          modifiers={[
            buttonStyle('glass'),
            buttonBorderShape('circle'),
            controlSize('large'),
            accessibilityLabel(t('bible.readingMode.exit')),
          ]}
        >
          <Image systemName="xmark" size={18} modifiers={[frame({ width: 28, height: 28 })]} />
        </Button>
      </Host>
      <AnimatedBox
        className={inColumn ? 'absolute' : 'absolute inset-y-0 justify-center'}
        style={inColumn ? { right, top: crossTop + BUTTON + 12 } : { right }}
        pointerEvents="box-none"
      >
        <Host matchContents colorScheme={colorScheme}>
          <GlassEffectContainer>
            <VStack
              spacing={0}
              modifiers={[
                padding({ vertical: 4 }),
                glassEffect({ glass: { variant: 'regular', interactive: true }, shape: 'capsule' }),
              ]}
            >
              <ColumnButton
                symbol={zen ? 'eye.slash.fill' : 'eye.slash'}
                label={t('bible.readingMode.zen')}
                onPress={() => dispatch(setReadingModeSettings({ zen: !zen }))}
              />
              <ColumnButton
                symbol="textformat.size"
                label={t('bible.readingMode.settings')}
                onPress={onOpenSettings}
              />
            </VStack>
          </GlassEffectContainer>
        </Host>
      </AnimatedBox>
    </AnimatedBox>
  )
}
