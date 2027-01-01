import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useAtomValue, useSetAtom } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { formatShortcut } from '~features/keyboard-shortcuts/keymap'
import { webFontFamily } from '~helpers/webFontFamily'
import { READER_BAR_HEIGHT } from '~state/tabTables'
import {
  addNewTabBesideAtom,
  behindEnlargedAtom,
  bringTabBackAtom,
  hasReaderBarAtom,
  smallTabIdsAtom,
  tabsAtom,
} from '~state/tabs'
import { useTheme } from '~themes/ThemeProvider'
import { pointOutTab } from './tabPages.web'
import { lastTabUndoAtom, undoTabsAtom } from './utils/tabUndo'
import { TabMark } from './WindowHeader.web'
import './readerBar.css'

/** How long the way back is offered. The keyboard keeps it. */
const UNDO_MS = 10_000

/**
 * Under the Tabs, clear of their own buttons: a new Tab beside them, the names of those put away or
 * behind the one shown alone, and for a while the way back from what was just closed.
 */
export default function ReaderBar({ right }: { right: number }) {
  const { t } = useTranslation()
  const theme = useTheme()
  const isShown = useAtomValue(hasReaderBarAtom)
  const add = useSetAtom(addNewTabBesideAtom)
  if (!isShown) return null
  const addLabel = `${t('tabs.newBeside')} (${formatShortcut('newTabBeside')})`
  return (
    <div
      className="bs-reader-bar"
      data-testid="reader-bar"
      style={
        {
          right,
          height: READER_BAR_HEIGHT,
          fontFamily: webFontFamily(theme.fontFamily.text),
          '--bar-surface': theme.colors.reverse,
          '--bar-border': theme.colors.border,
          '--bar-hover': theme.colors.lightGrey,
          '--bar-text': theme.colors.default,
          '--bar-muted': theme.colors.grey,
        } as CSSProperties
      }
    >
      <button
        type="button"
        className="bs-reader-bar-add"
        aria-label={t('tabs.newBeside')}
        title={addLabel}
        onClick={() => add()}
      >
        <FeatherIcon name="plus" size={18} color="grey" />
      </button>
      <SmallTabs />
      <UndoButton />
    </div>
  )
}

/** The names of the Tabs out of sight. Pressed, one is back in place. */
function SmallTabs() {
  const { t } = useTranslation()
  const theme = useTheme()
  const tabs = useAtomValue(tabsAtom)
  const smallTabIds = useAtomValue(smallTabIdsAtom)
  const behindTabIds = useAtomValue(behindEnlargedAtom)
  const bringBack = useSetAtom(bringTabBackAtom)
  const namesRef = useRef<HTMLDivElement>(null)
  const outOfSight = smallTabIds.length ? smallTabIds : behindTabIds
  useGlidingNames(namesRef, outOfSight.join())
  return (
    <div
      ref={namesRef}
      role="toolbar"
      aria-label={t('tabs.smallTabs')}
      className="bs-reader-bar-names"
    >
      {outOfSight.map(tabId => {
        const tab = tabs.find(candidate => candidate.id === tabId)
        if (!tab) return null
        return (
          <button
            key={tabId}
            type="button"
            data-small-tab={tabId}
            onClick={() => {
              bringBack(tabId)
              // The others come back with it: once in place, it says which one it is
              if (!smallTabIds.length) {
                setTimeout(() => pointOutTab(tabId, theme.colors.primary), 260)
              }
            }}
          >
            <TabMark type={tab.type} />
            <Text className="shrink min-w-0 text-[13px]" numberOfLines={1}>
              {/* Named after its verse, it would read as one more text. */}
              {tab.type === 'commentary' ? t('Commentaires') : tab.title}
            </Text>
          </button>
        )
      })}
    </div>
  )
}

/** Once one of them is back in place, the names after it close up. */
const useGlidingNames = (namesRef: { current: HTMLElement | null }, key: string) => {
  const placesRef = useRef(new Map<string, number>())
  useLayoutEffect(() => {
    const former = placesRef.current
    const names = [...(namesRef.current?.querySelectorAll<HTMLElement>('[data-small-tab]') ?? [])]
    placesRef.current = new Map(names.map(name => [name.dataset.smallTab!, name.offsetLeft]))
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    for (const name of names) {
      const x = (former.get(name.dataset.smallTab!) ?? name.offsetLeft) - name.offsetLeft
      if (!x) continue
      name.animate([{ transform: `translateX(${x}px)` }, { transform: 'none' }], {
        duration: 200,
        easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
      })
    }
  }, [namesRef, key])
}

/** Brings back the Tabs just closed, or taken off the screen. */
function UndoButton() {
  const { t } = useTranslation()
  const last = useAtomValue(lastTabUndoAtom)
  const undo = useSetAtom(undoTabsAtom)
  const [pastId, setPastId] = useState<number>()
  const id = last?.id
  useEffect(() => {
    if (id === undefined) return
    const timer = setTimeout(() => setPastId(id), UNDO_MS)
    return () => clearTimeout(timer)
  }, [id])
  return (
    <button
      type="button"
      className="bs-reader-bar-undo"
      data-past={id === undefined || id === pastId}
      aria-label={last && `${last.message}. ${t('Annuler')}`}
      title={last && `${last.message} (${formatShortcut('undoTabs')})`}
      onClick={() => undo()}
    >
      <FeatherIcon name="corner-up-left" size={15} color="grey" />
      {t('Annuler')}
    </button>
  )
}
