import { useEffect, useEffectEvent, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { useAtomValue, useSetAtom, useStore } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import { floatingShadow, radii } from '~common/ui/surfaces'
import Text from '~common/ui/Text'
import { useWorkspaceRoutePanel } from '~navigation/useWorkspaceRoutePanel'
import {
  behindEnlargedAtom,
  bringTabBackAtom,
  readerHeightAtom,
  readerWidthAtom,
  setTabWindowAtom,
  smallTabIdsAtom,
  tabsAtom,
  tabWindowsAtom,
  type TabWindow,
} from '~state/tabs'
import { keepInReader, resizeWindow, type TabFrame, type WindowEdges } from '~state/tabWindows'
import { useTheme } from '~themes/ThemeProvider'
import { findTabSurface, pointOutTab } from './tabPages.web'
import { DRAG_DISTANCE, skipNextClick } from './pointerDrag.web'
import { NOT_A_HANDLE } from './TabDrag.web'
import { TAB_WINDOW_LEVEL } from './TabScreen/TabScreen'
import { useTabMotion } from './useTabMotion.web'
import { TabMark } from './WindowHeader.web'

/** Outside the window, so that its scroll bar stays in reach; a finger needs more. */
const EDGE_OUTSIDE = 7
const EDGE_INSIDE = 3
const CORNER = 18
const KEYBOARD_STEP = 24
/** Strobi's bubble and the room around it, in the corner of the reader. */
const BUBBLE_ROOM = 78
const SMALL_TAB_HEIGHT = 34

/**
 * The Tabs that float above the columns: moved by their header, resized by their edges. Those put
 * away are only a name at the bottom of the reader. The Tabs themselves are placed by TabScreen.
 */
export default function TabWindows({ frame }: { frame: { current: HTMLElement | null } }) {
  const windows = useAtomValue(tabWindowsAtom)
  useTabMotion(frame)
  useHeaderMove(frame)
  return (
    <>
      {windows.map(tabWindow => (
        <WindowFrame key={tabWindow.tabId} tabWindow={tabWindow} />
      ))}
      <SmallTabs />
    </>
  )
}

const useReaderSize = () => {
  const store = useStore()
  return () => ({ width: store.get(readerWidthAtom), height: store.get(readerHeightAtom) })
}

/**
 * Shows a window at another place while it is held. The state learns of it once it is let go of:
 * drawing the Tabs again at each move would make the window lag behind the pointer.
 */
const showWindowAt = (
  tabId: string,
  { left, top, width, height }: TabFrame,
  readerHeight: number
) => {
  // As TabScreen and WindowFrame write them: the state then finds nothing left to change
  Object.assign(findTabSurface(tabId)?.style ?? {}, {
    left: `${left}px`,
    right: `calc(100% - ${left + width}px)`,
    top: `${top}px`,
    bottom: `${readerHeight - top - height}px`,
  })
  const edges = document.querySelector<HTMLElement>(
    `[data-tab-window-edges="${CSS.escape(tabId)}"]`
  )
  Object.assign(edges?.style ?? {}, {
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
    height: `${height}px`,
  })
}

/** A window follows the pointer, or the finger, held on its header. */
const useHeaderMove = (reader: { current: HTMLElement | null }) => {
  const store = useStore()
  const getReaderSize = useReaderSize()

  const start = useEffectEvent((event: globalThis.PointerEvent) => {
    if (event.button !== 0 || !event.isPrimary || !(event.target instanceof Element)) return
    if (event.target.closest(NOT_A_HANDLE) || !event.target.closest('[data-window-header]')) return
    const tabId = event.target.closest<HTMLElement>('[data-tab-window]')?.dataset.tabSurface
    const from = store.get(tabWindowsAtom).find(candidate => candidate.tabId === tabId)?.frame
    if (!tabId || !from) return
    const { clientX, clientY, pointerId } = event
    let isMoving = false
    let held = from

    const onMove = (move: globalThis.PointerEvent) => {
      if (move.pointerId !== pointerId) return
      const x = move.clientX - clientX
      const y = move.clientY - clientY
      if (!isMoving && Math.hypot(x, y) < DRAG_DISTANCE) return
      if (!isMoving) {
        isMoving = true
        document.documentElement.dataset.tabDragging = 'true'
        window.getSelection()?.removeAllRanges()
      }
      move.preventDefault()
      // The buttons of the header must not answer a move that starts on them.
      move.stopPropagation()
      const moved = { ...from, left: from.left + x, top: from.top + y }
      const reader = getReaderSize()
      held = keepInReader(moved, reader)
      showWindowAt(tabId, held, reader.height)
    }
    const release = (isKept: boolean) => {
      window.removeEventListener('pointermove', onMove, true)
      window.removeEventListener('pointerup', onUp, true)
      window.removeEventListener('pointercancel', onCancel, true)
      window.removeEventListener('keydown', onKeyDown, true)
      document.removeEventListener('selectstart', noSelection)
      delete document.documentElement.dataset.tabDragging
      if (!isMoving) return
      skipNextClick()
      if (isKept) store.set(setTabWindowAtom, { tabId, frame: held })
      else showWindowAt(tabId, from, getReaderSize().height)
    }
    const onUp = (up: globalThis.PointerEvent) => {
      if (up.pointerId === pointerId) release(true)
    }
    const onCancel = (cancel: globalThis.PointerEvent) => {
      if (cancel.pointerId === pointerId) release(false)
    }
    const onKeyDown = (key: globalThis.KeyboardEvent) => {
      if (key.key !== 'Escape' || !isMoving) return
      key.preventDefault()
      key.stopPropagation()
      release(false)
    }
    const noSelection = (selection: Event) => selection.preventDefault()

    window.addEventListener('pointermove', onMove, true)
    window.addEventListener('pointerup', onUp, true)
    window.addEventListener('pointercancel', onCancel, true)
    window.addEventListener('keydown', onKeyDown, true)
    document.addEventListener('selectstart', noSelection)
  })

  useEffect(() => {
    const surface = reader.current?.parentElement
    if (!surface) return
    const onPointerDown = (event: globalThis.PointerEvent) => start(event)
    surface.addEventListener('pointerdown', onPointerDown, true)
    return () => surface.removeEventListener('pointerdown', onPointerDown, true)
  }, [reader])
}

const EDGES: WindowEdges[] = [
  { x: 0, y: -1 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 1, y: 0 },
  // The corners stand over the ends of the edges
  { x: -1, y: -1 },
  { x: 1, y: -1 },
  { x: -1, y: 1 },
  { x: 1, y: 1 },
]

const getEdgeStyle = ({ x, y }: WindowEdges) => {
  const thickness = EDGE_OUTSIDE + EDGE_INSIDE
  const isCorner = x !== 0 && y !== 0
  const length = isCorner ? CORNER : thickness
  return {
    cursor: isCorner ? (x === y ? 'nwse-resize' : 'nesw-resize') : x ? 'ew-resize' : 'ns-resize',
    ...(x ? { width: length } : { left: 0, right: 0 }),
    ...(y ? { height: length } : { top: 0, bottom: 0 }),
    ...(x < 0 && { left: -EDGE_OUTSIDE }),
    ...(x > 0 && { right: -EDGE_OUTSIDE }),
    ...(y < 0 && { top: -EDGE_OUTSIDE }),
    ...(y > 0 && { bottom: -EDGE_OUTSIDE }),
    // The inside of a corner belongs to the window: its header, its scroll bar
    ...(isCorner && { clipPath: getCornerClip({ x, y }) }),
  }
}

const getCornerClip = ({ x, y }: WindowEdges) => {
  const near = EDGE_OUTSIDE + EDGE_INSIDE
  const points = [
    [0, 0],
    [CORNER, 0],
    [CORNER, near],
    [near, near],
    [near, CORNER],
    [0, CORNER],
  ].map(([a, b]) => `${x < 0 ? a : CORNER - a}px ${y < 0 ? b : CORNER - b}px`)
  return `polygon(${points.join(', ')})`
}

/** The edges of a window. Its last corner takes the keyboard: arrows move it, Shift resizes it. */
function WindowFrame({ tabWindow: { tabId, frame, level } }: { tabWindow: TabWindow }) {
  const { t } = useTranslation()
  const store = useStore()
  const setWindow = useSetAtom(setTabWindowAtom)
  const getReaderSize = useReaderSize()
  const pressRef = useRef<{ x: number; y: number; from: TabFrame; held?: TabFrame } | null>(null)

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    pressRef.current = { x: event.clientX, y: event.clientY, from: frame }
    window.addEventListener('keydown', onEscape, true)
  }
  /** The window goes back to the size it had. */
  const onEscape = (event: globalThis.KeyboardEvent) => {
    if (event.key !== 'Escape' || !pressRef.current) return
    event.preventDefault()
    event.stopPropagation()
    showWindowAt(tabId, pressRef.current.from, getReaderSize().height)
    pressRef.current = null
  }
  const onPointerMove = (event: PointerEvent, edges: WindowEdges) => {
    const press = pressRef.current
    if (!press) return
    const move = { x: event.clientX - press.x, y: event.clientY - press.y }
    const reader = getReaderSize()
    press.held = resizeWindow(press.from, edges, move, reader)
    showWindowAt(tabId, press.held, reader.height)
  }
  const onRelease = () => {
    const held = pressRef.current?.held
    pressRef.current = null
    window.removeEventListener('keydown', onEscape, true)
    if (held) setWindow({ tabId, frame: held })
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const x = { ArrowLeft: -KEYBOARD_STEP, ArrowRight: KEYBOARD_STEP }[event.key] ?? 0
    const y = { ArrowUp: -KEYBOARD_STEP, ArrowDown: KEYBOARD_STEP }[event.key] ?? 0
    // Read afresh: a held key goes faster than the window is drawn again
    const current = store.get(tabWindowsAtom).find(candidate => candidate.tabId === tabId)?.frame
    if ((!x && !y) || !current) return
    event.preventDefault()
    event.stopPropagation()
    const reader = getReaderSize()
    setWindow({
      tabId,
      frame: event.shiftKey
        ? resizeWindow(current, { x: 1, y: 1 }, { x, y }, reader)
        : keepInReader({ ...current, left: current.left + x, top: current.top + y }, reader),
    })
  }

  return (
    <div
      data-tab-window-edges={tabId}
      style={{
        position: 'absolute',
        ...frame,
        zIndex: TAB_WINDOW_LEVEL + 2 * level + 1,
        pointerEvents: 'none',
      }}
    >
      {EDGES.map(edges => {
        const takesKeys = edges.x === 1 && edges.y === 1
        return (
          <div
            key={`${edges.x}${edges.y}`}
            {...(takesKeys && {
              // The arrows are its own (keyboardTargets.ts)
              role: 'separator',
              tabIndex: 0,
              'aria-label': t('tabs.moveWindow'),
              onKeyDown,
            })}
            onPointerDown={onPointerDown}
            onPointerMove={event => onPointerMove(event, edges)}
            onLostPointerCapture={onRelease}
            style={{
              position: 'absolute',
              touchAction: 'none',
              pointerEvents: 'auto',
              ...getEdgeStyle(edges),
            }}
          />
        )
      })}
    </div>
  )
}

/**
 * The names of the Tabs put away, or behind the one shown alone, at the bottom of the reader.
 * Pressed, one is back in place.
 */
function SmallTabs() {
  const { t } = useTranslation()
  const theme = useTheme()
  const tabs = useAtomValue(tabsAtom)
  const smallTabIds = useAtomValue(smallTabIdsAtom)
  const behindTabIds = useAtomValue(behindEnlargedAtom)
  const bringBack = useSetAtom(bringTabBackAtom)
  const outOfSight = smallTabIds.length ? smallTabIds : behindTabIds
  // Beside the tabs, the side panel has the corner, and the bubble in it.
  const isBesidePanel = useWorkspaceRoutePanel().open
  if (!outOfSight.length) return null
  return (
    <div
      role="toolbar"
      aria-label={t('tabs.smallTabs')}
      style={{
        position: 'absolute',
        right: isBesidePanel ? 14 : BUBBLE_ROOM,
        bottom: 24,
        maxWidth: `calc(100% - ${BUBBLE_ROOM + 14}px)`,
        display: 'flex',
        flexWrap: 'wrap-reverse',
        justifyContent: 'flex-end',
        gap: 8,
        zIndex: 28,
      }}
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
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              height: SMALL_TAB_HEIGHT,
              maxWidth: 220,
              padding: '0 14px 0 8px',
              border: `1px solid ${theme.colors.border}`,
              borderRadius: radii.pill,
              background: theme.colors.surfaceRaised,
              color: theme.colors.default,
              cursor: 'pointer',
              pointerEvents: 'auto',
              ...floatingShadow,
            }}
          >
            <TabMark type={tab.type} />
            <Text className="shrink min-w-0 text-[13px] font-bold" numberOfLines={1}>
              {/* Named after its verse, it would read as one more text. */}
              {tab.type === 'commentary' ? t('Commentaires') : tab.title}
            </Text>
          </button>
        )
      })}
    </div>
  )
}
