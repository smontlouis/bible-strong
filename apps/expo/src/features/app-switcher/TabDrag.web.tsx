import { useEffect, useEffectEvent, useState } from 'react'
import { useAtomValue, useStore } from 'jotai/react'
import { createPortal } from 'react-dom'
import { floatingShadow, radii } from '~common/ui/surfaces'
import { webFontFamily } from '~helpers/webFontFamily'
import { tabsAtom } from '~state/tabs'
import { useTheme } from '~themes/ThemeProvider'
import { dropTabOnReader, findZoneAt, getReaderZones, ZoneFrame } from './ReaderDropZones.web'
import { PreviewTab } from './SidebarDragDrop.web'

/** The pointer goes this far before a press on a header becomes a move. */
export const DRAG_DISTANCE = 7
/** What keeps its own answer to a press held and moved. */
export const NOT_A_HANDLE =
  'input, textarea, select, [contenteditable="true"], [data-window-header-actions]'

type Drag = { tabId: string; x: number; y: number }

const findDraggedTab = (target: EventTarget | null) => {
  if (!(target instanceof Element) || target.closest(NOT_A_HANDLE)) return undefined
  const strip = target.closest<HTMLElement>('[data-tab-drag]')
  if (strip) return strip.dataset.tabDrag
  // A window goes with the pointer instead (TabWindows)
  if (!target.closest('[data-window-header="tab"]') || target.closest('[data-tab-window]'))
    return undefined
  return target.closest<HTMLElement>('[data-tab-surface]')?.dataset.tabSurface
}

/** Moves a Tab on screen by its header, or by its name in a strip, beside, above or below another. */
export default function TabDrag({ frame }: { frame: { current: HTMLElement | null } }) {
  const store = useStore()
  const tabs = useAtomValue(tabsAtom)
  const [drag, setDrag] = useState<Drag | null>(null)

  const drop = useEffectEvent(({ tabId, x, y }: Drag) => {
    const zone = findZoneAt(getReaderZones(store, tabId), x, y)
    if (zone) dropTabOnReader(store, tabId, { besideTabId: zone.besideTabId, side: zone.side })
  })

  useEffect(() => {
    const reader = frame.current?.parentElement
    if (!reader) return
    let release: (() => void) | undefined

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || event.pointerType === 'touch' || release) return
      const tabId = findDraggedTab(event.target)
      if (!tabId) return
      const start = { x: event.clientX, y: event.clientY }
      let current: Drag | null = null

      const onMove = (move: PointerEvent) => {
        if (!current && Math.hypot(move.clientX - start.x, move.clientY - start.y) < DRAG_DISTANCE)
          return
        if (!current) {
          document.documentElement.dataset.tabDragging = 'true'
          window.getSelection()?.removeAllRanges()
        }
        move.preventDefault()
        // The buttons of the header must not answer a move that starts on them.
        move.stopPropagation()
        current = { tabId, x: move.clientX, y: move.clientY }
        setDrag(current)
      }
      const onUp = (up: PointerEvent) => {
        const last = up.type === 'pointerup' ? current : null
        if (current) skipNextClick()
        release?.()
        if (last) drop(last)
      }
      const onKeyDown = (key: KeyboardEvent) => {
        if (key.key !== 'Escape' || !current) return
        key.preventDefault()
        key.stopPropagation()
        skipNextClick()
        release?.()
      }
      const skipNextClick = () => {
        const skip = (click: MouseEvent) => {
          click.preventDefault()
          click.stopPropagation()
        }
        window.addEventListener('click', skip, { capture: true, once: true })
        setTimeout(() => window.removeEventListener('click', skip, true), 300)
      }
      const noSelection = (selection: Event) => selection.preventDefault()

      window.addEventListener('pointermove', onMove, true)
      window.addEventListener('pointerup', onUp, true)
      window.addEventListener('pointercancel', onUp, true)
      window.addEventListener('keydown', onKeyDown, true)
      document.addEventListener('selectstart', noSelection)
      release = () => {
        window.removeEventListener('pointermove', onMove, true)
        window.removeEventListener('pointerup', onUp, true)
        window.removeEventListener('pointercancel', onUp, true)
        window.removeEventListener('keydown', onKeyDown, true)
        document.removeEventListener('selectstart', noSelection)
        delete document.documentElement.dataset.tabDragging
        release = undefined
        setDrag(null)
      }
    }
    reader.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      reader.removeEventListener('pointerdown', onPointerDown, true)
      release?.()
    }
  }, [frame])

  const tab = drag && tabs.find(({ id }) => id === drag.tabId)
  if (!drag || !tab) return null
  const zone = findZoneAt(getReaderZones(store, drag.tabId), drag.x, drag.y)
  return (
    <>
      {zone && <ZoneFrame zone={zone} isDropTarget />}
      <Ghost drag={drag}>
        <PreviewTab tabs={[tab]} />
      </Ghost>
    </>
  )
}

function Ghost({ drag, children }: { drag: Drag; children: React.ReactNode }) {
  const theme = useTheme()
  return createPortal(
    <div
      data-tab-drag-preview
      style={{
        position: 'fixed',
        left: 0,
        top: 0,
        transform: `translate(${drag.x + 12}px, ${drag.y + 10}px)`,
        maxWidth: 240,
        zIndex: 3000,
        borderRadius: radii.pill,
        background: theme.colors.surfaceRaised,
        color: theme.colors.default,
        fontFamily: webFontFamily(theme.fontFamily.text),
        ...floatingShadow,
        paddingInline: 4,
        pointerEvents: 'none',
      }}
    >
      {children}
    </div>,
    document.body
  )
}
