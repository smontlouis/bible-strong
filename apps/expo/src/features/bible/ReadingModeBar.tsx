import { useTranslation } from 'react-i18next'
import { useAtomValue, useSetAtom } from 'jotai/react'
import { useDispatch, useSelector } from 'react-redux'
import { Text, View } from 'react-native'
import type { RootState } from '~redux/modules/reducer'
import {
  readingControlsShownAtom,
  readingSettingsRequestAtom,
  readingTextModeAtom,
  readingBookmarkAtom,
  readingBookmarkRequestAtom,
  readingListenAtom,
  readingListenRequestAtom,
} from '~state/readingMode'
import { useTheme } from '~themes/ThemeProvider'
import { setReadingModeSettings } from '~redux/modules/user'
import { FeatherIcon } from '~common/ui/Icon'
import { MenuView, type MenuAction } from '~common/ui/MenuView'
import { floatingShadow, radii } from '~common/ui/surfaces'
import { AnimatedBox, TouchableBox } from '~common/ui/Box'
import { READING_MODE_BAR_HEIGHT } from './readingModeBarRoom'

const BAR_HEIGHT = READING_MODE_BAR_HEIGHT

/**
 * Reading mode's buttons where no native header carries them (the web, Android): floating over
 * the pages and shown at a tap on them, laid out as iOS's (ReadingModeToolbar). On the left the
 * cross; on the right the page's settings, and under « … » listening, the chapter's bookmark and
 * zen. The book and chapter, the version and the Strong display float at the bottom
 * (ReadingPassageCapsule).
 */
export default function ReadingModeBar({ top, onExit }: { top: number; onExit: () => void }) {
  const { t } = useTranslation()
  const dispatch = useDispatch()
  const theme = useTheme()
  const shown = useAtomValue(readingControlsShownAtom)
  const requestSettings = useSetAtom(readingSettingsRequestAtom)
  const zen = useSelector((state: RootState) => Boolean(state.user.bible.settings.readingMode?.zen))
  const textMode = useAtomValue(readingTextModeAtom)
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
  const round = { ...capsule, width: BAR_HEIGHT, justifyContent: 'center' as const }
  const group = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8 }
  const fade = {
    opacity: shown ? 1 : 0,
    transitionProperty: 'opacity' as const,
    transitionDuration: 150,
  }

  const actions: MenuAction[] = []
  // Plays the chapter, or opens the player on it once it is the one heard.
  if (listen.available)
    actions.push({
      id: 'listen',
      title: t(listen.playing ? 'bible.readingMode.player' : 'bible.readingMode.listen'),
      image: listen.playing ? 'waveform' : 'play.fill',
    })
  if (bookmark.available)
    actions.push({
      id: 'bookmark',
      title: t('bible.readingMode.bookmark'),
      image: bookmark.color ? 'bookmark.fill' : 'bookmark',
    })
  // An interlinear is already the text alone.
  if (!textMode?.interlinear)
    actions.push({
      id: 'zen',
      title: t('bible.readingMode.zen'),
      image: 'doc.plaintext',
      state: zen ? 'on' : 'off',
    })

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
        <TouchableBox
          style={round}
          accessibilityRole="button"
          accessibilityLabel={t('bible.readingMode.exit')}
          onPress={onExit}
        >
          <FeatherIcon name="x" size={18} />
        </TouchableBox>
      </AnimatedBox>
      <View style={{ flex: 1 }} pointerEvents="none" />
      <AnimatedBox style={[group, fade]}>
        <TouchableBox
          style={round}
          accessibilityRole="button"
          accessibilityLabel={t('bible.readingMode.settings')}
          onPress={() => requestSettings(n => n + 1)}
        >
          <Text style={{ ...label, fontSize: 16 }}>Aa</Text>
        </TouchableBox>
        {/* The rest under « … »: listening, the chapter's bookmark and zen. */}
        {actions.length > 0 && (
          <MenuView
            actions={actions}
            accessibilityLabel={t('accessibility.options')}
            onPressAction={({ nativeEvent }) => {
              if (nativeEvent.event === 'listen') requestListen(n => n + 1)
              else if (nativeEvent.event === 'bookmark') requestBookmark(n => n + 1)
              else if (nativeEvent.event === 'zen') dispatch(setReadingModeSettings({ zen: !zen }))
            }}
          >
            <View style={round}>
              <FeatherIcon name="more-horizontal" size={18} />
            </View>
          </MenuView>
        )}
      </AnimatedBox>
    </View>
  )
}
