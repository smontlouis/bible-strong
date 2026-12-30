import { useContext, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { BibleViewportContext } from '../BibleViewport.web'
import { placeBar, type BarPlace } from './layout'
import {
  findScroller,
  getColumn,
  getReaderBounds,
  isReaderShown,
  locateSelection,
} from './selectionText.web'
import type { SelectionBarTarget } from './types'

/**
 * Keeps the bar above its selection. Each frame reads where the text is: scrolling, a panel that
 * narrows the reader or the verses above move it without a sign the bar could wait for.
 */
export default function useBarPlacement(
  barRef: RefObject<HTMLDivElement | null>,
  target: SelectionBarTarget,
  isRequested: boolean
) {
  const viewportRef = useContext(BibleViewportContext)
  /** The width the reader leaves to the bar, or null while the reader is off screen. */
  const [readerWidth, setReaderWidth] = useState<number | null>(null)
  const { version, words } = target
  const verses = target.verseKeys.join()
  const annotationId = typeof words === 'object' ? words.annotationId : undefined
  const hasWords = words === 'selection'
  const isDragging = useRef(false)

  // While a handle or a finger draws the selection, the bar leaves the text to it. Drawing words out of
  // selected verses starts before the bar is asked for them.
  useLayoutEffect(() => {
    let start: { x: number; y: number } | null = null
    const press = (event: PointerEvent) => {
      const { target: pressed } = event
      // Neither a button of the reader nor its scroll bar
      const isText =
        event.button === 0 &&
        pressed instanceof HTMLElement &&
        viewportRef?.current?.contains(pressed) &&
        !pressed.closest('button, a, [role="button"]') &&
        event.offsetX <= (pressed.clientWidth || Infinity)
      start = isText ? { x: event.clientX, y: event.clientY } : null
    }
    const move = (event: PointerEvent) => {
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 4) {
        isDragging.current = true
      }
    }
    const release = () => {
      start = null
      isDragging.current = false
    }
    window.addEventListener('pointerdown', press, true)
    window.addEventListener('pointermove', move, true)
    window.addEventListener('pointerup', release, true)
    window.addEventListener('pointercancel', release, true)
    return () => {
      release()
      window.removeEventListener('pointerdown', press, true)
      window.removeEventListener('pointermove', move, true)
      window.removeEventListener('pointerup', release, true)
      window.removeEventListener('pointercancel', release, true)
    }
  }, [viewportRef])

  useLayoutEffect(() => {
    if (!isRequested) return
    const followed: SelectionBarTarget = {
      verseKeys: verses.split(','),
      version,
      words: annotationId ? { annotationId } : hasWords ? 'selection' : undefined,
    }
    let frame = 0
    let side: BarPlace['side'] | undefined
    const follow = () => {
      frame = requestAnimationFrame(follow)
      const viewport = viewportRef?.current
      if (!viewport || !isReaderShown(viewport)) return setReaderWidth(null)
      const place = locateSelection(viewport, followed)
      const bounds = getReaderBounds(viewport, place?.element ?? viewport)
      setReaderWidth(Math.floor(bounds.right - bounds.left))
      const bar = barRef.current
      if (!bar) return
      const position =
        place &&
        placeBar({
          bounds,
          column: getColumn(place.element),
          selection: place,
          width: bar.offsetWidth,
          height: bar.offsetHeight,
          isRightToLeft: place.isRightToLeft,
        })
      const isVisible = !!position?.isVisible && !isDragging.current
      bar.toggleAttribute('data-away', !isVisible)
      bar.inert = !isVisible
      if (!position) return
      // From one end of the selection to the other, it goes out and comes back
      if (side && side !== position.side) bar.animate({ opacity: [0, 1] }, 200)
      side = position.side
      bar.style.transform = `translate(${Math.round(position.left)}px, ${Math.round(position.top)}px)`
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [isRequested, verses, version, annotationId, hasWords, viewportRef, barRef])

  // The bar is not in the reader: the wheel turned over it scrolls the text all the same.
  const isShown = isRequested && readerWidth !== null
  useEffect(() => {
    const bar = barRef.current
    if (!isShown || !bar) return
    const scrollText = (event: WheelEvent) => {
      const viewport = viewportRef?.current
      const place = viewport && locateSelection(viewport, { verseKeys: verses.split(','), version })
      if (!place || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return
      findScroller(viewport, place.element).scrollBy({ top: event.deltaY })
    }
    bar.addEventListener('wheel', scrollText, { passive: true })
    return () => bar.removeEventListener('wheel', scrollText)
  }, [isShown, verses, version, viewportRef, barRef])

  return isRequested ? readerWidth : null
}
