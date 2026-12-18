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
} from '~state/readingMode'
import { setReadingModeSettings } from '~redux/modules/user'

/**
 * Reading mode's buttons in the native header of its screen, shown with the status bar at a tap
 * on the page: the cross on the left; on the right the Strong display (« S », for a Bible that has
 * it), zen and the page's settings. iOS places them
 * itself: across the top on an iPad, in the status bar's column on an iPhone Duo held open.
 */
export default function ReadingModeToolbar() {
  const { t } = useTranslation()
  const router = useRouter()
  const dispatch = useDispatch()
  const shown = useAtomValue(readingControlsShownAtom)
  const requestSettings = useSetAtom(readingSettingsRequestAtom)
  const zen = useSelector((state: RootState) => Boolean(state.user.bible.settings.readingMode?.zen))
  const textMode = useAtomValue(readingTextModeAtom)
  const requestTextMode = useSetAtom(readingTextModeRequestAtom)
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
          hidden={!shown || !textMode}
          selected={Boolean(textMode?.active)}
          accessibilityLabel={
            textMode?.kind === 'interlinear'
              ? t('Options du texte original')
              : t('Choisir l’affichage de la Bible Strong')
          }
          onPress={() => requestTextMode(n => n + 1)}
        >
          <Stack.Toolbar.Label>S</Stack.Toolbar.Label>
        </Stack.Toolbar.Button>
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
