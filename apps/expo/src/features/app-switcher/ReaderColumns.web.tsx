import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useAtom, useAtomValue, useSetAtom, useStore } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import {
  getReaderColumns,
  getSmallTabIds,
  MIN_TAB_COLUMN_ROOM,
  TAB_COLUMN_GAP,
  type TabColumn,
} from '~state/tabTables'
import TabDrag from './TabDrag.web'
import TabFollowing from './TabFollowing.web'
import TabRoutes from './TabRoutes.web'
import TabStrip from './TabStrip.web'
import TabWindows from './TabWindows.web'
import {
  activeTabIdAtom,
  activeTabIndexAtom,
  activeTabTableAtom,
  bringTabBackAtom,
  enlargedTabIdAtom,
  leadTabIdAtom,
  readerHeightAtom,
  readerWidthAtom,
  resizeTabTableAtom,
  sideBySideTabsAtom,
  tabColumnsAtom,
  tabColumnWidthsAtom,
  tabsAtom,
} from '~state/tabs'
import { workspaceReaderColumnsAtom } from '~navigation/useWorkspaceRoutePanel'
import {
  isBlockingOverlayOpen,
  isEditingTarget,
} from '~features/keyboard-shortcuts/keyboardTargets'
import { radii } from '~common/ui/surfaces'
import { useTheme } from '~themes/ThemeProvider'

/** Set on each Tab's surface by TabScreen. */
const TAB_SURFACE = '[data-tab-surface]'
const KEYBOARD_STEP = 0.05
/** The handle in the middle of the gap. */
const GRIP_WIDTH = 4
const GRIP_HEIGHT = 44

/**
 * The Tabs side by side in the web workspace's reader: measures the room they have, makes the one
 * pressed the active Tab, and lets their common edge be dragged. The Tabs themselves are placed by
 * TabScreen, which keeps them mounted.
 */
export default function ReaderColumns() {
  return useAtomValue(sideBySideTabsAtom) ? <Columns /> : null
}

/** Where the columns stand, each of one or several Tabs. */
const getPlaces = (columns: TabColumn[] | null) =>
  (columns ?? []).filter((column, i, all) => all[i - 1]?.start !== column.start)

function Columns() {
  const store = useStore()
  const frameRef = useRef<HTMLDivElement>(null)
  const setReaderWidth = useSetAtom(readerWidthAtom)
  const setReaderHeight = useSetAtom(readerHeightAtom)
  const leadTabId = useAtomValue(leadTabIdAtom)
  const rememberLead = useSetAtom(leadTabIdAtom)
  const columns = useAtomValue(tabColumnsAtom)

  useLayoutEffect(() => {
    const frame = frameRef.current
    if (!frame) return
    const measure = () => {
      // Hidden behind another page, the reader keeps the width it had.
      if (frame.offsetWidth > 0) setReaderWidth(frame.offsetWidth)
      if (frame.offsetHeight > 0) setReaderHeight(frame.offsetHeight)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(frame)
    return () => {
      observer.disconnect()
      setReaderWidth(0)
      setReaderHeight(0)
    }
  }, [setReaderWidth, setReaderHeight])

  // Another kind of Tab may become active: the text last worked in still leads.
  useEffect(() => {
    rememberLead()
  }, [leadTabId, rememberLead])

  // Shown alone, a Tab is so until another one is selected, or Escape is pressed.
  const activeTabId = useAtomValue(activeTabIdAtom)
  const [enlargedTabId, setEnlargedTabId] = useAtom(enlargedTabIdAtom)
  useEffect(() => {
    if (!enlargedTabId) return
    if (enlargedTabId !== activeTabId) {
      setEnlargedTabId(null)
      return
    }
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (isEditingTarget(event.target) || isBlockingOverlayOpen()) return
      setEnlargedTabId(null)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [activeTabId, enlargedTabId, setEnlargedTabId])

  // Before anything in the column answers the press: what it opens belongs to the active Tab.
  useEffect(() => {
    const reader = frameRef.current?.parentElement
    if (!reader) return
    const activate = (event: PointerEvent) => {
      if (!(event.target instanceof Element)) return
      const tabId = event.target.closest<HTMLElement>(TAB_SURFACE)?.dataset.tabSurface
      if (!tabId || tabId === store.get(activeTabIdAtom)) return
      const index = store.get(tabsAtom).findIndex(tab => tab.id === tabId)
      if (index >= 0) store.set(activeTabIndexAtom, index)
    }
    reader.addEventListener('pointerdown', activate, true)
    return () => reader.removeEventListener('pointerdown', activate, true)
  }, [store])

  const table = useAtomValue(activeTabTableAtom)
  // Selected by any other way than its name, a Tab put away is back for good.
  const bringBack = useSetAtom(bringTabBackAtom)
  const isActiveSmall = !!table && getSmallTabIds(table).includes(activeTabId)
  useEffect(() => {
    if (isActiveSmall) bringBack(activeTabId)
  }, [activeTabId, bringBack, isActiveSmall])

  const readerWidth = useAtomValue(readerWidthAtom)
  const laidCount = table ? getReaderColumns(table, readerWidth).length : 0
  const columnCount = Math.max(1, laidCount)
  const setColumnCount = useSetAtom(workspaceReaderColumnsAtom)
  useEffect(() => {
    setColumnCount(columnCount)
    return () => setColumnCount(0)
  }, [columnCount, setColumnCount])
  const places = getPlaces(columns)
  const isFolded = places.length < laidCount
  return (
    <div ref={frameRef} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      <TabRoutes />
      {leadTabId && <TabFollowing />}
      <TabDrag frame={frameRef} />
      {columns?.map(
        column =>
          column.strip && (
            <TabStrip key={column.strip.join()} column={column} tabIds={column.strip} />
          )
      )}
      {/* Columns that take turns have no width of their own to change. */}
      {!isFolded &&
        places.slice(1).map((place, i) => <ColumnEdge key={i} index={i} position={place.start} />)}
      <TabWindows frame={frameRef} />
    </div>
  )
}

/** The gap between two columns: dragged, moved with the arrows, or double-clicked to even them. */
function ColumnEdge({ index, position }: { index: number; position: number }) {
  const { t } = useTranslation()
  const theme = useTheme()
  const store = useStore()
  const resize = useSetAtom(resizeTabTableAtom)
  const setWidths = useSetAtom(tabColumnWidthsAtom)
  const [isHeld, setHeld] = useState(false)
  const [isPointed, setPointed] = useState(false)

  /** Widths of the columns with this edge at a share of the reader's width. */
  const widthsAt = (share: number) => {
    const columns = getPlaces(store.get(tabColumnsAtom))
    if (!columns[index + 1]) return undefined
    const minimum = MIN_TAB_COLUMN_ROOM / store.get(readerWidthAtom)
    const edge = Math.min(
      Math.max(share, columns[index].start + minimum),
      columns[index + 1].end - minimum
    )
    return columns.map((column, i) =>
      i === index
        ? edge - column.start
        : i === index + 1
          ? column.end - edge
          : column.end - column.start
    )
  }
  const moveTo = (share: number) => {
    const table = store.get(activeTabTableAtom)
    const widths = widthsAt(share)
    if (table && widths) resize({ tableId: table.id, widths })
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={t('tabs.resizeColumns')}
      aria-valuenow={Math.round(position * 100)}
      tabIndex={0}
      onPointerEnter={() => setPointed(true)}
      onPointerLeave={() => setPointed(false)}
      onPointerDown={event => {
        if (event.button !== 0) return
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)
        setHeld(true)
      }}
      onPointerMove={event => {
        const table = store.get(activeTabTableAtom)
        const reader = event.currentTarget.parentElement?.getBoundingClientRect()
        if (!isHeld || !table || !reader) return
        const widths = widthsAt((event.clientX - reader.left) / reader.width)
        if (widths) setWidths({ tableId: table.id, widths })
      }}
      onLostPointerCapture={() => {
        setHeld(false)
        const dragged = store.get(tabColumnWidthsAtom)
        if (dragged) resize(dragged)
        setWidths(null)
      }}
      onDoubleClick={() => {
        const columns = getPlaces(store.get(tabColumnsAtom))
        if (columns[index + 1]) moveTo((columns[index].start + columns[index + 1].end) / 2)
      }}
      onKeyDown={(event: KeyboardEvent) => {
        const step =
          event.key === 'ArrowLeft'
            ? -KEYBOARD_STEP
            : event.key === 'ArrowRight'
              ? KEYBOARD_STEP
              : 0
        if (!step) return
        event.preventDefault()
        event.stopPropagation()
        // Read afresh: a held key goes faster than the columns are drawn again
        const columns = getPlaces(store.get(tabColumnsAtom))
        if (columns[index + 1]) moveTo(columns[index + 1].start + step)
      }}
      style={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: `calc(${position * 100}% - ${TAB_COLUMN_GAP / 2}px)`,
        width: TAB_COLUMN_GAP,
        cursor: 'col-resize',
        touchAction: 'none',
        pointerEvents: 'auto',
        // Above the headers of the Tabs, under what the workspace floats over the reader
        zIndex: 5,
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: `calc(50% - ${GRIP_HEIGHT / 2}px)`,
          height: GRIP_HEIGHT,
          left: (TAB_COLUMN_GAP - GRIP_WIDTH) / 2,
          width: GRIP_WIDTH,
          borderRadius: radii.pill,
          background: isHeld || isPointed ? theme.colors.primary : theme.colors.border,
        }}
      />
    </div>
  )
}
