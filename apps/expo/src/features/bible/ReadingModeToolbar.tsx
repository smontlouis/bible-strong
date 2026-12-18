import { Stack, useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useAtomValue, useSetAtom } from 'jotai/react'
import { useDispatch, useSelector } from 'react-redux'
import type { RootState } from '~redux/modules/reducer'
import {
  readingControlsShownAtom,
  readingSettingsRequestAtom,
  readingTextModeAtom,
  readingTextModeRequestAtom,
  readingPassageAtom,
  readingSelectorRequestAtom,
  readingBookmarkAtom,
  readingBookmarkRequestAtom,
  readingListenAtom,
  readingListenRequestAtom,
} from '~state/readingMode'
import { Platform, PlatformColor, Pressable, Text, View } from 'react-native'
import { useTheme } from '~themes/ThemeProvider'
import { setReadingModeSettings } from '~redux/modules/user'

/**
 * Reading mode's buttons in the native header of its screen, shown with the status bar at a tap
 * on the page: on the left the cross, and the book and chapter, the version and the Strong display
 * (« S », for a Bible that has it) in one capsule; on the right listening, the chapter's
 * bookmark, zen and the page's settings. iOS
 * places them itself: across the top on an iPad, in the status bar's column on an iPhone Duo
 * held open.
 */
// The system's colours on the bar's glass, as its own buttons use them
const labelColor = Platform.OS === 'ios' ? PlatformColor('label') : '#000'
const separatorColor = Platform.OS === 'ios' ? PlatformColor('separator') : '#0002'

export default function ReadingModeToolbar() {
  const { t } = useTranslation()
  const router = useRouter()
  const dispatch = useDispatch()
  const shown = useAtomValue(readingControlsShownAtom)
  const requestSettings = useSetAtom(readingSettingsRequestAtom)
  const zen = useSelector((state: RootState) => Boolean(state.user.bible.settings.readingMode?.zen))
  const textMode = useAtomValue(readingTextModeAtom)
  const requestTextMode = useSetAtom(readingTextModeRequestAtom)
  const passage = useAtomValue(readingPassageAtom)
  const requestSelector = useSetAtom(readingSelectorRequestAtom)
  const theme = useTheme()
  const bookmark = useAtomValue(readingBookmarkAtom)
  const requestBookmark = useSetAtom(readingBookmarkRequestAtom)
  const listen = useAtomValue(readingListenAtom)
  const requestListen = useSetAtom(readingListenRequestAtom)
  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          headerTransparent: true,
          headerBackVisible: false,
          // A swipe from the edge turns the page, not back out of reading mode.
          gestureEnabled: false,
          title: '',
        }}
      />
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button
          hidden={!shown}
          icon="xmark"
          accessibilityLabel={t('bible.readingMode.exit')}
          onPress={() => router.back()}
        />
        {/* The passage, the version and the Strong display share one capsule, as in the
            reader's header: a custom view, since iOS gives each titled button its own. */}
        <Stack.Toolbar.View hidden={!shown || !passage}>
          <View
            style={{ flexDirection: 'row', alignItems: 'center', height: 36, paddingHorizontal: 4 }}
          >
            <Pressable
              style={{ paddingHorizontal: 10, height: 36, justifyContent: 'center' }}
              accessibilityRole="button"
              accessibilityLabel={t('accessibility.chooseBookAndChapter', {
                reference: passage?.reference ?? '',
              })}
              onPress={() => requestSelector({ kind: 'book', id: Date.now() })}
            >
              <Text style={{ color: labelColor, fontSize: 15, fontWeight: '700' }}>
                {passage?.reference ?? ''}
              </Text>
            </Pressable>
            <View style={{ width: 1, height: 16, backgroundColor: separatorColor }} />
            <Pressable
              style={{ paddingHorizontal: 10, height: 36, justifyContent: 'center' }}
              accessibilityRole="button"
              accessibilityLabel={t('accessibility.chooseVersion', {
                version: passage?.version ?? '',
              })}
              onPress={() => requestSelector({ kind: 'version', id: Date.now() })}
            >
              <Text style={{ color: labelColor, fontSize: 15, fontWeight: '700' }}>
                {passage?.version ?? ''}
              </Text>
            </Pressable>
            {textMode && (
              <>
                <View style={{ width: 1, height: 16, backgroundColor: separatorColor }} />
                <Pressable
                  style={{ paddingHorizontal: 10, height: 36, justifyContent: 'center' }}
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
                      color: textMode.active ? theme.colors.primary : labelColor,
                      fontSize: 17,
                      fontWeight: '700',
                      fontFamily: Platform.OS === 'android' ? 'serif' : 'Georgia',
                    }}
                  >
                    S
                  </Text>
                </Pressable>
              </>
            )}
          </View>
        </Stack.Toolbar.View>
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        {/* Plays the chapter, or opens the player on it once it is the one heard. */}
        <Stack.Toolbar.Button
          hidden={!shown || !listen.available}
          icon={listen.playing ? 'waveform' : 'play.fill'}
          accessibilityLabel={t(
            listen.playing ? 'bible.readingMode.player' : 'bible.readingMode.listen'
          )}
          onPress={() => requestListen(n => n + 1)}
        />
        <Stack.Toolbar.Button
          hidden={!shown || !bookmark.available}
          icon={bookmark.color ? 'bookmark.fill' : 'bookmark'}
          accessibilityLabel={t('bible.readingMode.bookmark')}
          onPress={() => requestBookmark(n => n + 1)}
        />
        {/* An interlinear is already the text alone. */}
        <Stack.Toolbar.Button
          hidden={!shown || Boolean(textMode?.interlinear)}
          icon={zen ? 'doc.plaintext.fill' : 'doc.plaintext'}
          accessibilityLabel={t('bible.readingMode.zen')}
          onPress={() => dispatch(setReadingModeSettings({ zen: !zen }))}
        />
        <Stack.Toolbar.Button
          hidden={!shown}
          icon="textformat.size"
          accessibilityLabel={t('bible.readingMode.settings')}
          onPress={() => requestSettings(n => n + 1)}
        />
      </Stack.Toolbar>
    </>
  )
}
