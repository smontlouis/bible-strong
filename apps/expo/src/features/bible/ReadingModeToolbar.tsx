import { Stack, useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useAtomValue, useSetAtom } from 'jotai/react'
import { useDispatch, useSelector } from 'react-redux'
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
import { setReadingModeSettings } from '~redux/modules/user'

/**
 * Reading mode's buttons in the native header of its screen, shown with the status bar at a tap
 * on the page: on the left the cross; on the right the page's settings, and under « … » listening,
 * the chapter's bookmark and zen. The book and chapter, the version and the Strong display float at the bottom
 * (ReadingPassageCapsule). iOS
 * places them itself: across the top on an iPad, in the status bar's column on an iPhone Duo
 * held open.
 */
export default function ReadingModeToolbar() {
  const { t } = useTranslation()
  const router = useRouter()
  const dispatch = useDispatch()
  const shown = useAtomValue(readingControlsShownAtom)
  const requestSettings = useSetAtom(readingSettingsRequestAtom)
  const zen = useSelector((state: RootState) => Boolean(state.user.bible.settings.readingMode?.zen))
  const textMode = useAtomValue(readingTextModeAtom)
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
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          hidden={!shown}
          icon="textformat.size"
          accessibilityLabel={t('bible.readingMode.settings')}
          onPress={() => requestSettings(n => n + 1)}
        />
        {/* The rest under « … »: listening, the chapter's bookmark and zen. */}
        <Stack.Toolbar.Menu
          hidden={!shown}
          icon="ellipsis"
          accessibilityLabel={t('accessibility.options')}
        >
          {/* Plays the chapter, or opens the player on it once it is the one heard. */}
          <Stack.Toolbar.MenuAction
            hidden={!listen.available}
            icon={listen.playing ? 'waveform' : 'play.fill'}
            onPress={() => requestListen(n => n + 1)}
          >
            {t(listen.playing ? 'bible.readingMode.player' : 'bible.readingMode.listen')}
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction
            hidden={!bookmark.available}
            icon={bookmark.color ? 'bookmark.fill' : 'bookmark'}
            onPress={() => requestBookmark(n => n + 1)}
          >
            {t('bible.readingMode.bookmark')}
          </Stack.Toolbar.MenuAction>
          {/* An interlinear is already the text alone. */}
          <Stack.Toolbar.MenuAction
            hidden={Boolean(textMode?.interlinear)}
            icon="doc.plaintext"
            isOn={zen}
            onPress={() => dispatch(setReadingModeSettings({ zen: !zen }))}
          >
            {t('bible.readingMode.zen')}
          </Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
      </Stack.Toolbar>
    </>
  )
}
