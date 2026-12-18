import { useEffect } from 'react'
import { getDefaultStore } from 'jotai/vanilla'
import { useSetAtom } from 'jotai/react'
import { readingModeAtom } from '~state/readingMode'
import { activeTabIndexAtom, tabsAtomsAtom } from '~state/tabs'
import { bookPageTurnAtom, bookRightToLeftAtom } from './bookPageTurn'
import ReadingModeBar from './ReadingModeBar'

/** Where the bar floats, from the window's top (its room: WorkspaceLayout). */
const BAR_TOP = 12
/** A wheel's or a trackpad's move that turns a page, and the wait before the next turn. */
const WHEEL_THRESHOLD = 24
const WHEEL_COOLDOWN_MS = 450

/** The element a key typed goes to, when it is not the page's: a field, an editor. */
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))

/**
 * Reading mode's buttons on the web, which has no route for it: its bar floats over the reader
 * (WorkspaceLayout). The arrow keys, Page Up/Down, Space, the wheel and the trackpad turn the
 * pages, and Escape leaves.
 */
export default function ReadingModeToolbar() {
  const setReadingMode = useSetAtom(readingModeAtom)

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

  return <ReadingModeBar top={BAR_TOP} onExit={() => setReadingMode(false)} />
}
