import { useDroppable } from '@dnd-kit/react'
import { pointerIntersection } from '@dnd-kit/collision'
import { useAtomValue, useStore } from 'jotai/react'
import type { Store } from 'jotai/vanilla/store'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import Color from 'color'
import { radii } from '~common/ui/surfaces'
import { webFontFamily } from '~helpers/webFontFamily'
import { MIN_TAB_COLUMN_WIDTH, type TabSide } from '~state/tabTables'
import {
  placeTabBesideAtom,
  readerWidthAtom,
  sideBySideTabsAtom,
  visibleTabIdsAtom,
} from '~state/tabs'
import { useTheme } from '~themes/ThemeProvider'

const ZONE_ID = 'reader-zone:'
const SIDES: TabSide[] = ['left', 'right']

/** The side of the reader a dragged Tab is over, from the id of its drop target. */
export const getReaderZoneSide = (id: unknown): TabSide | undefined =>
  SIDES.find(side => id === `${ZONE_ID}${side}`)

/** Drops a Tab of the sidebar on one side of the reader, beside the Tab that stays on the other. */
export const dropTabOnReader = (store: Store, tabId: string, side: TabSide) => {
  const others = store.get(visibleTabIdsAtom).filter(id => id && id !== tabId)
  const besideTabId = side === 'right' ? others[0] : others.at(-1)
  if (besideTabId) store.set(placeTabBesideAtom, { tabId, besideTabId, side })
}

/** The two halves of the reader, while a Tab is dragged from the sidebar. */
export default function ReaderDropZones({ tabId }: { tabId: string }) {
  const store = useStore()
  const enabled = useAtomValue(sideBySideTabsAtom)
  const readerWidth = useAtomValue(readerWidthAtom)
  const reader = document.querySelector<HTMLElement>('[data-testid="workspace-reader-motion"]')
  // Alone on screen, the dragged Tab has nothing to go beside.
  const hasOther = store.get(visibleTabIdsAtom).some(id => id && id !== tabId)
  if (
    !enabled ||
    !hasOther ||
    readerWidth < 2 * MIN_TAB_COLUMN_WIDTH ||
    // Another page covers it: nothing to lay the Tab beside.
    !reader?.offsetWidth
  )
    return null
  return createPortal(
    SIDES.map(side => <Zone key={side} side={side} />),
    reader
  )
}

function Zone({ side }: { side: TabSide }) {
  const { t } = useTranslation()
  const theme = useTheme()
  const { ref, isDropTarget } = useDroppable({
    id: `${ZONE_ID}${side}`,
    accept: 'tab',
    collisionPriority: 3,
    collisionDetector: pointerIntersection,
  })
  return (
    <div
      ref={ref}
      data-reader-zone={side}
      style={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        [side]: 0,
        width: '50%',
        padding: 8,
        boxSizing: 'border-box',
        zIndex: 10,
      }}
    >
      {isDropTarget && (
        <div
          style={{
            height: '100%',
            boxSizing: 'border-box',
            display: 'grid',
            placeItems: 'center',
            borderRadius: radii.control,
            border: `2px dashed ${theme.colors.primary}`,
            background: Color(theme.colors.primary).alpha(0.12).string(),
          }}
        >
          <span
            style={{
              padding: '6px 14px',
              borderRadius: radii.pill,
              background: theme.colors.surfaceRaised,
              color: theme.colors.primary,
              fontFamily: webFontFamily(theme.fontFamily.text),
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            {t(side === 'left' ? 'tabs.onTheLeft' : 'tabs.onTheRight')}
          </span>
        </div>
      )}
    </div>
  )
}
