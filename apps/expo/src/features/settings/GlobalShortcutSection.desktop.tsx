import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { HStack } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import ListSection, { ListRow } from '~common/ui/ListSection'
import Text from '~common/ui/Text'
import {
  type GlobalShortcutError,
  type GlobalShortcutState,
  acceleratorKeys,
  acceleratorOf,
  readGlobalShortcut,
  setGlobalShortcut,
} from '~desktop/globalShortcut'
import Keycap from '~features/keyboard-shortcuts/Keycap'
import { isMacPlatform } from '~features/keyboard-shortcuts/keymap'

type KeyboardLayout = { getLayoutMap: () => Promise<Map<string, string>> }

/** The letters of the reader's layout, where the webview tells them (WebView2, not WKWebView). */
const useKeyboardLayout = () => {
  const [layout, setLayout] = useState<Map<string, string>>()
  useEffect(() => {
    const keyboard = (navigator as Navigator & { keyboard?: KeyboardLayout }).keyboard
    keyboard
      ?.getLayoutMap()
      .then(setLayout)
      .catch(() => {})
  }, [])
  return layout
}

/**
 * The shortcut that brings the desktop app forward from any other app. Off until the reader
 * records one: a global shortcut takes its combination from every app of the system.
 */
const GlobalShortcutSection = () => {
  const { t } = useTranslation()
  const mac = isMacPlatform()
  const layout = useKeyboardLayout()
  const [state, setState] = useState<GlobalShortcutState>()
  const [recording, setRecording] = useState(false)
  const [unheard, setUnheard] = useState(false)
  const [error, setError] = useState<GlobalShortcutError>()

  const refresh = () =>
    readGlobalShortcut()
      .then(setState)
      .catch(() => setState({ shortcut: null, registered: false }))

  useEffect(() => {
    refresh()
  }, [])

  // While recording, the next combination is the shortcut: no shortcut of the workspace runs.
  // One the system or another app holds never reaches the page, which only hears its modifiers
  // go down, then up or the window lose the focus: the footer then says why nothing happens.
  useEffect(() => {
    if (!recording) return
    let holding = false
    const onKeyDown = (event: KeyboardEvent) => {
      event.preventDefault()
      event.stopImmediatePropagation()
      holding = event.metaKey || event.ctrlKey || event.altKey
      if (event.code === 'Escape' && !event.metaKey && !event.ctrlKey && !event.altKey) {
        setRecording(false)
        return
      }
      const accelerator = acceleratorOf(event)
      if (!accelerator) return
      setRecording(false)
      setGlobalShortcut(accelerator)
        .then(() => setError(undefined))
        .catch((reason: GlobalShortcutError) => setError(reason))
        .finally(refresh)
    }
    const onLetGo = () => {
      if (holding) setUnheard(true)
      holding = false
    }
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('keyup', onLetGo, true)
    window.addEventListener('blur', onLetGo)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('keyup', onLetGo, true)
      window.removeEventListener('blur', onLetGo)
    }
  }, [recording])

  if (!state) return null

  const turnOff = () => {
    setError(undefined)
    setGlobalShortcut(null)
      .catch(() => {})
      .finally(refresh)
  }

  const footer = recording
    ? t(unheard ? 'globalShortcut.unheard' : 'globalShortcut.recording')
    : error
      ? t(`globalShortcut.error.${error}`)
      : state.shortcut && !state.registered
        ? t('globalShortcut.error.taken')
        : t('globalShortcut.hint')

  return (
    <ListSection title={t('globalShortcut.title')} footer={footer}>
      <ListRow
        label={t('globalShortcut.bringForward')}
        icon={<FeatherIcon name="command" size={17} color="primary" />}
        iconTint="primary"
        onPress={() => {
          setError(undefined)
          setUnheard(false)
          setRecording(value => !value)
        }}
        accessibilityHint={t('globalShortcut.record')}
        trailing={
          recording ? (
            <Text className="text-[15px] text-link">{t('globalShortcut.pressKeys')}</Text>
          ) : state.shortcut ? (
            <HStack className="items-center gap-[4px] shrink-0">
              {acceleratorKeys(state.shortcut, mac, layout).map(key => (
                <Keycap key={key} label={key} />
              ))}
            </HStack>
          ) : (
            <Text className="text-[15px] text-grey">{t('globalShortcut.off')}</Text>
          )
        }
      />
      {state.shortcut && !recording ? (
        <ListRow
          label={t('globalShortcut.turnOff')}
          destructive
          hasChevron={false}
          onPress={turnOff}
        />
      ) : null}
    </ListSection>
  )
}

export default GlobalShortcutSection
