import { Platform } from 'react-native'
import { LayoutAnimationConfig } from 'react-native-reanimated'
import { useResponsiveWorkspace } from '~features/app-switcher/utils/useResponsiveWorkspace'
import { colorWithOpacity, resolveThemeColor } from '~themes/colorValues'
import { floatingShadow } from '~common/ui/surfaces'
import { useTheme as useStylingTheme } from '~themes/ThemeProvider'
import { useAtomValue } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import { useSelector } from 'react-redux'
import type { RootState } from '~redux/modules/reducer'
import { isFooterAudioEnabled } from '~redux/modules/user'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { isBibleOverlayOpenAtom } from 'src/state/app'
import { floatingMiniPlayerHeightAtom } from '~features/app-switcher/utils/floatingMiniPlayer'
import { useReaderBookPose } from '~helpers/useBookPose'
import { useFooterFullScreen } from './footerFullScreen'
import {
  CHAPTER_NAV_ICON_SIZE,
  chapterNavButtonStyle,
  chapterNavBesidePlayOffset,
  chapterNavSideOffset,
  isTooNarrowForSideButtons,
} from './chapterNavButton'
import Box, { AnimatedBox, AnimatedHStack, AnimatedTouchableBox } from '~common/ui/Box'
import { colorTransition, popIn } from '~common/ui/motion'
import { FeatherIcon } from '~common/ui/Icon'
import { useBottomBarHeightInTab } from '~features/app-switcher/context/TabContext'
import { useSharedColumnWidth } from '~features/app-switcher/tabColumnWidth'
import AudioButton from './AudioButton'
import MusicButton, { MUSIC_BUTTON_SIZE } from '~features/bible-audio/ui/MusicButton'
/** Past the chapter buttons' height, so that they leave nothing on screen when hidden. */
const FOOTER_HIDDEN_MARGIN = 60

export interface BasicFooterProps {
  isParallel?: boolean
  /** Versions side by side: on a computer they fill the page, sides included. */
  hasColumns?: boolean
  onPlay: () => void
  isPlaying: boolean
  isDisabled?: boolean
  isLoading?: boolean
  hasError: boolean
  onPrevChapter?: () => void
  onNextChapter?: () => void
  type?: 'url' | 'tts'
  /** No audio: a Book introduction has no text to hear (ADR-0121). */
  hidesAudio?: boolean
}

const BasicFooter = ({
  isParallel = false,
  hasColumns = false,
  onPlay,
  isPlaying,
  isDisabled,
  isLoading,
  hasError,
  onPrevChapter,
  onNextChapter,
  type,
  hidesAudio = false,
}: BasicFooterProps) => {
  const { bottomBarHeight } = useBottomBarHeightInTab()
  const isWide = useResponsiveWorkspace()
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const columnWidth = useSharedColumnWidth()
  // Native keeps the arrows down by the play button, wide or narrow; so does a narrow column of the
  // web and parallel columns, where they would cover the text.
  const isNarrowColumn = columnWidth !== undefined && isTooNarrowForSideButtons(columnWidth)
  const hasNoSideRoom = isNarrowColumn || (Platform.OS === 'web' && isWide && hasColumns)
  const arrowsDown = Platform.OS !== 'web' || hasNoSideRoom
  const sideOffset = hasNoSideRoom ? chapterNavBesidePlayOffset : chapterNavSideOffset(isParallel)
  const isFullScreenBible = useFooterFullScreen()
  const isBibleOverlayOpen = useAtomValue(isBibleOverlayOpenAtom)
  // The reader can hide the play and music block in the Bible settings; the chapter arrows stay.
  const audioSetting = useSelector((state: RootState) =>
    isFooterAudioEnabled(state.user.bible.settings.footerAudio)
  )
  // Native, wide with the sidebar hidden or floating: the small audio player floats at the bottom
  // left, and the footer row rises above it rather than slide under it. Held like a book, the
  // player sits in the middle, over the fold, in place of play and music; the arrows stay down.
  const floatingPlayerHeight = useAtomValue(floatingMiniPlayerHeightAtom)
  const bookPose = useReaderBookPose()
  const showAudio = audioSetting && !hidesAudio && !(bookPose && floatingPlayerHeight > 0)
  const bottomOffset =
    10 + bottomBarHeight + (isWide && Platform.OS !== 'web' && !bookPose ? floatingPlayerHeight : 0)
  // In full screen the arrows slide out below the screen. Play and music stay, down where the tab
  // bar was (narrow) or where they are (wide: no bar leaves), always clear of the home indicator.
  const fullScreenTranslateY = isFullScreenBible ? bottomOffset + FOOTER_HIDDEN_MARGIN : 0
  const playTranslateY = isFullScreenBible ? Math.max(0, bottomBarHeight - insets.bottom) : 0

  // Reading mode shows the pages alone: they turn by swiping.
  if (isBibleOverlayOpen || bookPose) return null

  return (
    <Box
      pointerEvents="box-none"
      className="absolute top-0 w-full h-full self-center"
      style={{ maxWidth: isWide && !isParallel && Platform.OS !== 'web' ? 710 : undefined }}
    >
      <AnimatedTouchableBox
        className="border-continuous overflow-visible bg-surface-raised items-center justify-center absolute"
        disabled={isDisabled || !onPrevChapter}
        onPress={onPrevChapter}
        accessibilityRole="button"
        accessibilityLabel={t('accessibility.previousChapter')}
        accessibilityState={{ disabled: isDisabled || !onPrevChapter }}
        style={[
          chapterNavButtonStyle,
          {
            left: sideOffset,
            opacity: isDisabled || !onPrevChapter ? 0.6 : 1,
          },
          [
            {
              bottom: arrowsDown ? bottomOffset : '50%',
              opacity: isDisabled || !onPrevChapter ? 0.6 : 1,
            },
            {
              transform: [{ translateY: fullScreenTranslateY }],
              transitionProperty: ['transform', 'bottom'],
              transitionDuration: 300,
            },
          ],
        ]}
      >
        <FeatherIcon name="chevron-left" size={CHAPTER_NAV_ICON_SIZE} color="tertiary" />
      </AnimatedTouchableBox>
      {showAudio && (
        <PlayableButtons
          onPlay={onPlay}
          isPlaying={isPlaying}
          isDisabled={isDisabled}
          isLoading={isLoading}
          hasError={hasError}
          type={type}
          translateY={playTranslateY}
          bottom={bottomOffset}
        />
      )}
      <AnimatedTouchableBox
        className="border-continuous overflow-visible items-center justify-center bg-surface-raised absolute"
        disabled={isDisabled || !onNextChapter}
        onPress={onNextChapter}
        accessibilityRole="button"
        accessibilityLabel={t('accessibility.nextChapter')}
        accessibilityState={{ disabled: isDisabled || !onNextChapter }}
        style={[
          chapterNavButtonStyle,
          {
            right: sideOffset,
            opacity: isDisabled || !onNextChapter ? 0.6 : 1,
          },
          [
            {
              bottom: arrowsDown ? bottomOffset : '50%',
              opacity: isDisabled || !onNextChapter ? 0.6 : 1,
            },
            {
              transform: [{ translateY: fullScreenTranslateY }],
              transitionProperty: ['transform', 'bottom'],
              transitionDuration: 300,
            },
          ],
        ]}
      >
        <FeatherIcon name="chevron-right" size={CHAPTER_NAV_ICON_SIZE} color="tertiary" />
      </AnimatedTouchableBox>
    </Box>
  )
}

type PlayableButtonsProps = Pick<
  BasicFooterProps,
  'onPlay' | 'isPlaying' | 'isDisabled' | 'isLoading' | 'hasError' | 'type'
> & {
  translateY: number
  bottom: number
}

const PlayableButtons = ({
  onPlay,
  isPlaying,
  isDisabled,
  isLoading,
  hasError,
  type,
  translateY,
  bottom,
}: PlayableButtonsProps) => {
  const stylingTheme = useStylingTheme()

  const { t } = useTranslation()
  const accessibilityLabel = hasError
    ? t('accessibility.audioUnavailable')
    : isLoading
      ? t('accessibility.audioLoading')
      : isPlaying
        ? t('bibleAudio.open')
        : t('accessibility.playAudio')

  return (
    // One block floats over the text: the Bible audio and the music, each in its own circle.
    <AnimatedHStack
      className="border-continuous overflow-visible absolute self-center flex-row items-center rounded-full p-[5px] gap-[6px]"
      style={[
        {
          bottom,
          backgroundColor: resolveThemeColor(stylingTheme, 'surfaceRaised'),
          ...floatingShadow,
        },
        {
          transform: [{ translateY }],
          transitionProperty: ['transform', 'bottom'],
          transitionDuration: 300,
        },
      ]}
    >
      <AnimatedTouchableBox
        className="border-continuous overflow-visible items-center justify-center rounded-full relative"
        disabled={isDisabled}
        activeOpacity={0.5}
        onPress={onPlay}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled: isDisabled, busy: isLoading }}
        style={{
          ...colorTransition,
          width: MUSIC_BUTTON_SIZE,
          height: MUSIC_BUTTON_SIZE,
          opacity: isDisabled ? 0.6 : 1,
          backgroundColor: isPlaying
            ? resolveThemeColor(stylingTheme, 'primary')
            : (colorWithOpacity(stylingTheme.colors.default, 0.06) ?? 'transparent'),
        }}
      >
        {/* The speaker turns white on blue with a small pop when the passage plays. */}
        <LayoutAnimationConfig skipEntering>
          <AnimatedBox
            key={hasError ? 'error' : isPlaying && isLoading ? 'loading' : isPlaying ? 'on' : 'off'}
            entering={popIn}
          >
            <AudioButton isPlaying={isPlaying} isLoading={isLoading} error={hasError} type={type} />
          </AnimatedBox>
        </LayoutAnimationConfig>
      </AnimatedTouchableBox>
      <MusicButton />
    </AnimatedHStack>
  )
}

export default BasicFooter
