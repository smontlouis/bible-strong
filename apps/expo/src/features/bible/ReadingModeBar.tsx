import { useTranslation } from 'react-i18next'
import { useAtomValue, useSetAtom } from 'jotai/react'
import { useDispatch, useSelector } from 'react-redux'
import { Platform, Pressable, Text, View } from 'react-native'
import type { RootState } from '~redux/modules/reducer'
import {
  readingControlsShownAtom,
  readingPassageAtom,
  readingSelectorRequestAtom,
  readingSettingsRequestAtom,
  readingTextModeAtom,
  readingTextModeRequestAtom,
  readingBookmarkAtom,
  readingBookmarkRequestAtom,
  readingListenAtom,
  readingListenRequestAtom,
} from '~state/readingMode'
import { useTheme } from '~themes/ThemeProvider'
import { setReadingModeSettings } from '~redux/modules/user'
import { FeatherIcon, IonIcon } from '~common/ui/Icon'
import { floatingShadow, radii } from '~common/ui/surfaces'
import { AnimatedBox } from '~common/ui/Box'
import { READING_MODE_BAR_HEIGHT } from './readingModeBarRoom'

const BAR_HEIGHT = READING_MODE_BAR_HEIGHT

/**
 * Reading mode's buttons where no native header carries them (the web, Android): floating over
 * the pages and shown at a tap on them, as on iOS. On the left the cross, and the book and
 * chapter, the version and the Strong display in one capsule; on the right listening, the
 * chapter's bookmark, zen and the page's settings.
 */
export default function ReadingModeBar({ top, onExit }: { top: number; onExit: () => void }) {
  const { t } = useTranslation()
  const dispatch = useDispatch()
  const theme = useTheme()
  const shown = useAtomValue(readingControlsShownAtom)
  const requestSettings = useSetAtom(readingSettingsRequestAtom)
  const zen = useSelector((state: RootState) => Boolean(state.user.bible.settings.readingMode?.zen))
  const textMode = useAtomValue(readingTextModeAtom)
  const requestTextMode = useSetAtom(readingTextModeRequestAtom)
  const passage = useAtomValue(readingPassageAtom)
  const requestSelector = useSetAtom(readingSelectorRequestAtom)
  const bookmark = useAtomValue(readingBookmarkAtom)
  const requestBookmark = useSetAtom(readingBookmarkRequestAtom)
  const listen = useAtomValue(readingListenAtom)
  const requestListen = useSetAtom(readingListenRequestAtom)

  const capsule = {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    height: BAR_HEIGHT,
    borderRadius: radii.pill,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...floatingShadow,
  }
  const label = { color: theme.colors.default, fontSize: 15, fontWeight: '700' as const }
  const separator = (
    <View style={{ width: 1, height: 16, backgroundColor: theme.colors.separator }} />
  )
  const segment = { paddingHorizontal: 12, height: BAR_HEIGHT, justifyContent: 'center' as const }
  const round = { ...capsule, width: BAR_HEIGHT, justifyContent: 'center' as const }
  const group = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8 }
  const fade = {
    opacity: shown ? 1 : 0,
    transitionProperty: 'opacity' as const,
    transitionDuration: 150,
  }

  return (
    <View
      testID="reading-mode-bar"
      // Hidden, the clicks go to the pages under it.
      pointerEvents={shown ? 'box-none' : 'none'}
      style={{
        position: 'absolute',
        top,
        left: 16,
        right: 16,
        flexDirection: 'row',
        alignItems: 'center',
        zIndex: 10,
      }}
    >
      <AnimatedBox style={[group, fade]}>
        <Pressable
          style={round}
          accessibilityRole="button"
          accessibilityLabel={t('bible.readingMode.exit')}
          onPress={onExit}
        >
          <FeatherIcon name="x" size={18} />
        </Pressable>
        {passage && (
          <View style={capsule}>
            <Pressable
              style={segment}
              accessibilityRole="button"
              accessibilityLabel={t('accessibility.chooseBookAndChapter', {
                reference: passage.reference,
              })}
              onPress={() => requestSelector({ kind: 'book', id: Date.now() })}
            >
              <Text style={label}>{passage.reference}</Text>
            </Pressable>
            {separator}
            <Pressable
              style={segment}
              accessibilityRole="button"
              accessibilityLabel={t('accessibility.chooseVersion', { version: passage.version })}
              onPress={() => requestSelector({ kind: 'version', id: Date.now() })}
            >
              <Text style={label}>{passage.version}</Text>
            </Pressable>
            {textMode && (
              <>
                {separator}
                <Pressable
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
                  <Text
                    style={{
                      ...label,
                      fontSize: 17,
                      fontFamily: Platform.OS === 'android' ? 'serif' : 'Georgia, serif',
                      color: textMode.active ? theme.colors.primary : theme.colors.default,
                    }}
                  >
                    S
                  </Text>
                </Pressable>
              </>
            )}
          </View>
        )}
      </AnimatedBox>
      <View style={{ flex: 1 }} pointerEvents="none" />
      <AnimatedBox style={[group, fade]}>
        {/* Plays the chapter, or opens the player on it once it is the one heard. */}
        {listen.available && (
          <Pressable
            style={round}
            accessibilityRole="button"
            accessibilityLabel={t(
              listen.playing ? 'bible.readingMode.player' : 'bible.readingMode.listen'
            )}
            onPress={() => requestListen(n => n + 1)}
          >
            <FeatherIcon
              name={listen.playing ? 'volume-2' : 'play'}
              size={18}
              color={listen.playing ? 'primary' : undefined}
            />
          </Pressable>
        )}
        {bookmark.available && (
          <Pressable
            style={round}
            accessibilityRole="button"
            accessibilityState={{ selected: Boolean(bookmark.color) }}
            accessibilityLabel={t('bible.readingMode.bookmark')}
            onPress={() => requestBookmark(n => n + 1)}
          >
            <IonIcon
              name={bookmark.color ? 'bookmark' : 'bookmark-outline'}
              size={18}
              color={bookmark.color}
            />
          </Pressable>
        )}
        {/* An interlinear is already the text alone. */}
        {!textMode?.interlinear && (
          <Pressable
            style={round}
            accessibilityRole="button"
            accessibilityState={{ selected: zen }}
            accessibilityLabel={t('bible.readingMode.zen')}
            onPress={() => dispatch(setReadingModeSettings({ zen: !zen }))}
          >
            <FeatherIcon name="file-text" size={18} color={zen ? 'primary' : undefined} />
          </Pressable>
        )}
        <Pressable
          style={round}
          accessibilityRole="button"
          accessibilityLabel={t('bible.readingMode.settings')}
          onPress={() => requestSettings(n => n + 1)}
        >
          <FeatherIcon name="type" size={18} />
        </Pressable>
      </AnimatedBox>
    </View>
  )
}
