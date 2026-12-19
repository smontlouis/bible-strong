import { useTranslation } from 'react-i18next'
import { useAtomValue, useSetAtom } from 'jotai/react'
import { Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  readingControlsShownAtom,
  readingPassageAtom,
  readingSelectorRequestAtom,
  readingTextModeAtom,
  readingTextModeRequestAtom,
} from '~state/readingMode'
import { floatingMiniPlayerHeightAtom } from '~features/app-switcher/utils/floatingMiniPlayer'
import { useTheme } from '~themes/ThemeProvider'
import { floatingShadow, radii } from '~common/ui/surfaces'
import { AnimatedBox, TouchableBox } from '~common/ui/Box'
import { READING_MODE_BAR_HEIGHT } from './readingModeBarRoom'

const HEIGHT = READING_MODE_BAR_HEIGHT
/** Room between the capsule and the home bar, as the floating audio player keeps. */
const BOTTOM_GAP = 12

/**
 * Reading mode's book and chapter, version and Strong display (« S », for a Bible that has it)
 * in one capsule floating at the bottom of the screen, in its middle, over the audio player when
 * it plays. Shown and hidden with the other buttons at a tap on the page, with its own fade.
 */
export default function ReadingPassageCapsule() {
  const { t } = useTranslation()
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const shown = useAtomValue(readingControlsShownAtom)
  const passage = useAtomValue(readingPassageAtom)
  const requestSelector = useSetAtom(readingSelectorRequestAtom)
  const textMode = useAtomValue(readingTextModeAtom)
  const requestTextMode = useSetAtom(readingTextModeRequestAtom)
  const playerHeight = useAtomValue(floatingMiniPlayerHeightAtom)
  if (!passage) return null

  const label = { color: theme.colors.default, fontSize: 15, fontWeight: '700' as const }
  const segment = { paddingHorizontal: 12, height: HEIGHT, justifyContent: 'center' as const }
  const separator = (
    <View style={{ width: 1, height: 16, backgroundColor: theme.colors.separator }} />
  )

  return (
    <View
      testID="reading-passage-capsule"
      // Hidden, the touches go to the pages under it.
      pointerEvents={shown ? 'box-none' : 'none'}
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: insets.bottom + BOTTOM_GAP + playerHeight,
        alignItems: 'center',
        zIndex: 10,
      }}
    >
      <AnimatedBox
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          height: HEIGHT,
          borderRadius: radii.pill,
          backgroundColor: theme.colors.surfaceRaised,
          borderWidth: 1,
          borderColor: theme.colors.border,
          ...floatingShadow,
          opacity: shown ? 1 : 0,
          transform: [{ translateY: shown ? 0 : 8 }],
          transitionProperty: ['opacity', 'transform'],
          transitionDuration: 200,
        }}
      >
        <TouchableBox
          style={segment}
          accessibilityRole="button"
          accessibilityLabel={t('accessibility.chooseBookAndChapter', {
            reference: passage.reference,
          })}
          onPress={() => requestSelector({ kind: 'book', id: Date.now() })}
        >
          <Text style={label}>{passage.reference}</Text>
        </TouchableBox>
        {separator}
        <TouchableBox
          style={segment}
          accessibilityRole="button"
          accessibilityLabel={t('accessibility.chooseVersion', { version: passage.version })}
          onPress={() => requestSelector({ kind: 'version', id: Date.now() })}
        >
          <Text style={label}>{passage.version}</Text>
        </TouchableBox>
        {textMode && (
          <>
            {separator}
            <TouchableBox
              style={segment}
              accessibilityRole="button"
              accessibilityState={{ selected: textMode.active }}
              accessibilityLabel={
                textMode.kind === 'interlinear'
                  ? t('Options du texte original')
                  : t('Choisir l’affichage de la Bible Strong')
              }
              onPress={() => requestTextMode(n => n + 1)}
            >
              {/* The Strong mark of the reader's header, in a serif face */}
              <Text
                style={{
                  ...label,
                  fontSize: 17,
                  fontFamily: 'Georgia',
                  color: textMode.active ? theme.colors.primary : theme.colors.default,
                }}
              >
                S
              </Text>
            </TouchableBox>
          </>
        )}
      </AnimatedBox>
    </View>
  )
}
