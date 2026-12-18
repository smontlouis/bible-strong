import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { getDefaultStore } from 'jotai/vanilla'
import { useAtomValue, useSetAtom } from 'jotai/react'
import { useDispatch, useSelector } from 'react-redux'
import { Pressable, Text, View } from 'react-native'
import type { RootState } from '~redux/modules/reducer'
import {
  readingControlsShownAtom,
  readingModeAtom,
  readingPassageAtom,
  readingSelectorRequestAtom,
  readingSettingsRequestAtom,
  readingTextModeAtom,
  readingTextModeRequestAtom,
} from '~state/readingMode'
import { activeTabIndexAtom, tabsAtomsAtom } from '~state/tabs'
import { bookPageTurnAtom, bookRightToLeftAtom } from './bookPageTurn'
import { useTheme } from '~themes/ThemeProvider'
import { setReadingModeSettings } from '~redux/modules/user'
import { FeatherIcon } from '~common/ui/Icon'
import { floatingShadow, radii } from '~common/ui/surfaces'
import { AnimatedBox } from '~common/ui/Box'

const BAR_HEIGHT = 40
/** A wheel's or a trackpad's move that turns a page, and the wait before the next turn. */
const WHEEL_THRESHOLD = 24
const WHEEL_COOLDOWN_MS = 450

/** The element a key typed goes to, when it is not the page's: a field, an editor. */
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))

/**
 * Reading mode's buttons on the web, which has no native header: floating over the pages and shown
 * at a click on them, as on iOS. On the left the cross, and the book and chapter, the version and
 * the Strong display in one capsule; on the right zen and the page's settings. The arrow keys, the
 * wheel and the trackpad turn the pages, and Escape leaves.
 */
export default function ReadingModeToolbar() {
  const { t } = useTranslation()
  const dispatch = useDispatch()
  const theme = useTheme()
  const shown = useAtomValue(readingControlsShownAtom)
  const setReadingMode = useSetAtom(readingModeAtom)
  const requestSettings = useSetAtom(readingSettingsRequestAtom)
  const zen = useSelector((state: RootState) => Boolean(state.user.bible.settings.readingMode?.zen))
  const textMode = useAtomValue(readingTextModeAtom)
  const requestTextMode = useSetAtom(readingTextModeRequestAtom)
  const passage = useAtomValue(readingPassageAtom)
  const requestSelector = useSetAtom(readingSelectorRequestAtom)

  useEffect(() => {
    const activeTabId = () => {
      const store = getDefaultStore()
      const tabAtom = store.get(tabsAtomsAtom)[store.get(activeTabIndexAtom)]
      return tabAtom ? store.get(tabAtom).id : undefined
    }
    const turn = (direction: 'next' | 'previous') => {
      const tabId = activeTabId()
      if (tabId) getDefaultStore().set(bookPageTurnAtom, { tabId, direction, id: Date.now() })
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isTyping(event.target)) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === 'Escape') {
        event.preventDefault()
        setReadingMode(false)
        return
      }
      // Hebrew's next page lies on the left.
      const tabId = activeTabId()
      const rightToLeft = Boolean(tabId && getDefaultStore().get(bookRightToLeftAtom)[tabId])
      const forward = rightToLeft ? 'ArrowLeft' : 'ArrowRight'
      const backward = rightToLeft ? 'ArrowRight' : 'ArrowLeft'
      const direction =
        event.key === forward || event.key === 'PageDown' || event.key === ' '
          ? 'next'
          : event.key === backward || event.key === 'PageUp'
            ? 'previous'
            : null
      if (!direction) return
      event.preventDefault()
      turn(direction)
    }
    // A mouse wheel or a trackpad turns them too, one page per gesture.
    let wheelTurnedAt = 0
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || !(event.target instanceof Element)) return
      if (event.target.closest('[role="dialog"], [aria-modal="true"]')) return
      const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY)
      const delta = horizontal ? event.deltaX : event.deltaY
      if (Math.abs(delta) < WHEEL_THRESHOLD) return
      event.preventDefault()
      if (event.timeStamp - wheelTurnedAt < WHEEL_COOLDOWN_MS) return
      wheelTurnedAt = event.timeStamp
      turn(delta > 0 ? 'next' : 'previous')
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('wheel', onWheel)
    }
  }, [setReadingMode])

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
      testID="reading-mode-toolbar"
      // Hidden, the clicks go to the pages under it.
      pointerEvents={shown ? 'box-none' : 'none'}
      style={{
        position: 'absolute',
        top: 12,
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
          onPress={() => setReadingMode(false)}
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
                      fontFamily: 'Georgia, serif',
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
