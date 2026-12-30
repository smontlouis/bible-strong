import { useDroppable } from '@dnd-kit/react'
import { pointerIntersection } from '@dnd-kit/collision'
import { useAtomValue, useStore } from 'jotai/react'
import type { Store } from 'jotai/vanilla/store'
import { createPortal } from 'react-dom'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Color from 'color'
import { radii } from '~common/ui/surfaces'
import { webFontFamily } from '~helpers/webFontFamily'
import {
  getReaderColumns,
  MAX_TAB_COLUMNS,
  MIN_TAB_COLUMN_ROOM,
  MIN_TAB_ROW_HEIGHT,
  type TabColumn,
  type TabSide,
} from '~state/tabTables'
import {
  activeTabIdAtom,
  activeTabTableAtom,
  placeTabBesideAtom,
  readerHeightAtom,
  readerWidthAtom,
  sideBySideTabsAtom,
  tabColumnsAtom,
} from '~state/tabs'
import { useTheme } from '~themes/ThemeProvider'

const ZONE_ID = 'reader-zone:'

type ReaderZone = { besideTabId: string; side: TabSide }

/** Where in the reader a dragged Tab is, from the id of its drop target. */
export const getReaderZone = (id: unknown): ReaderZone | undefined => {
  if (typeof id !== 'string' || !id.startsWith(ZONE_ID)) return undefined
  const [side, ...tabId] = id.slice(ZONE_ID.length).split(':')
  return { side: side as TabSide, besideTabId: tabId.join(':') }
}

/** Drops a Tab of the sidebar on one side of a Tab on screen. */
export const dropTabOnReader = (store: Store, tabId: string, zone: ReaderZone) => {
  store.set(placeTabBesideAtom, { tabId, ...zone })
}

const LABELS: Record<TabSide, string> = {
  left: 'tabs.onTheLeft',
  right: 'tabs.onTheRight',
  above: 'tabs.above',
  below: 'tabs.below',
}
const isBeside = (side: TabSide) => side === 'left' || side === 'right'

type ZonePlace = ReaderZone & {
  column: TabColumn
  /** How much of the width of the Tab its left and right sides take. */
  share: number
}

const findReader = () =>
  document.querySelector<HTMLElement>('[data-testid="workspace-reader-motion"]')

/** The sides of the Tabs on screen where a Tab may go. */
export const getReaderZones = (store: Store, tabId: string): ZonePlace[] => {
  const readerWidth = store.get(readerWidthAtom)
  const readerHeight = store.get(readerHeightAtom)
  const columns = store.get(tabColumnsAtom) ?? [
    { tabId: store.get(activeTabIdAtom), start: 0, end: 1, top: 0, bottom: 1 },
  ]
  // Alone on screen, the dragged Tab has nothing to go beside.
  const others = columns.filter(column => column.tabId && column.tabId !== tabId)
  // Another page covers the reader: nothing to lay the Tab beside.
  if (!store.get(sideBySideTabsAtom) || !findReader()?.offsetWidth) return []

  const table = store.get(activeTabTableAtom)
  const starts = new Set(columns.map(column => column.start))
  // The dragged Tab leaves the column it had alone.
  const own = columns.find(column => column.tabId === tabId)
  const freed = own && own.top === 0 && own.bottom === 1 && !own.strip ? 1 : 0
  const count =
    Math.max(starts.size, table ? getReaderColumns(table, readerWidth).length : 1) - freed
  const hasColumn = count < MAX_TAB_COLUMNS && readerWidth >= (count + 1) * MIN_TAB_COLUMN_ROOM
  return others.flatMap(column => {
    const rows = columns.filter(({ start }) => start === column.start).length
    const hasRow = !column.strip && readerHeight >= (rows + 1) * MIN_TAB_ROW_HEIGHT
    const sides: TabSide[] = [
      ...(hasColumn ? (['left', 'right'] as const) : []),
      ...(hasRow ? (['above', 'below'] as const) : []),
    ]
    return sides.map(side => ({
      besideTabId: column.tabId,
      side,
      column,
      share: hasColumn && hasRow ? 0.3 : 0.5,
    }))
  })
}

/** The side of a Tab a point of the window is over. */
export const findZoneAt = (zones: ZonePlace[], x: number, y: number) => {
  const reader = findReader()?.getBoundingClientRect()
  if (!reader?.width || !reader.height) return undefined
  const across = (x - reader.left) / reader.width
  const down = (y - reader.top) / reader.height
  return zones.find(({ column, side, share }) => {
    const left = (across - column.start) / (column.end - column.start)
    const top = (down - column.top) / (column.bottom - column.top)
    if (left < 0 || left > 1 || top < 0 || top > 1) return false
    if (side === 'left') return left <= share
    if (side === 'right') return left >= 1 - share
    const middle = share < 0.5 ? share : 0
    if (left < middle || left > 1 - middle) return false
    return side === 'above' ? top <= 0.5 : top > 0.5
  })
}

/** The sides of each Tab on screen, while a Tab is dragged from the sidebar. */
export default function ReaderDropZones({ tabId }: { tabId: string }) {
  const store = useStore()
  // Read again when the room of the reader changes.
  useAtomValue(readerWidthAtom)
  useAtomValue(readerHeightAtom)
  const zones = getReaderZones(store, tabId)
  const reader = findReader()
  if (!zones.length || !reader) return null
  return createPortal(
    zones.map(zone => <Zone key={`${zone.besideTabId}-${zone.side}`} zone={zone} />),
    reader
  )
}

const percent = (share: number) => `${share * 100}%`

function Zone({ zone }: { zone: ZonePlace }) {
  const { side, column, share } = zone
  const { ref, isDropTarget } = useDroppable({
    id: `${ZONE_ID}${side}:${column.tabId}`,
    accept: 'tab',
    collisionPriority: 3,
    collisionDetector: pointerIntersection,
  })
  const middle = share < 0.5 ? share : 0
  return (
    <ZoneFrame zone={zone} isDropTarget={isDropTarget}>
      <div
        ref={ref}
        data-reader-zone={side}
        style={{
          position: 'absolute',
          ...(isBeside(side)
            ? { top: 0, bottom: 0, [side]: 0, width: percent(share) }
            : {
                left: percent(middle),
                right: percent(middle),
                height: '50%',
                [side === 'above' ? 'top' : 'bottom']: 0,
              }),
        }}
      />
    </ZoneFrame>
  )
}

/** Over a Tab on screen, shows where the dragged one goes: the half of it that it takes. */
export function ZoneFrame({
  zone: { column, side },
  isDropTarget,
  children,
}: {
  zone: ZonePlace
  isDropTarget: boolean
  children?: ReactNode
}) {
  const { t } = useTranslation()
  const theme = useTheme()
  return (
    <div
      style={{
        position: 'absolute',
        left: percent(column.start),
        right: percent(1 - column.end),
        top: percent(column.top),
        bottom: percent(1 - column.bottom),
        zIndex: 30,
        pointerEvents: 'none',
      }}
    >
      {children}
      {isDropTarget && (
        <div
          style={{
            position: 'absolute',
            left: side === 'right' ? '50%' : 8,
            right: side === 'left' ? '50%' : 8,
            top: side === 'below' ? '50%' : 8,
            bottom: side === 'above' ? '50%' : 8,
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
            {t(LABELS[side])}
          </span>
        </div>
      )}
    </div>
  )
}
