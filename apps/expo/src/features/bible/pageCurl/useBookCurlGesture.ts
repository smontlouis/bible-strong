import { useRef, useState } from 'react'
import { Platform } from 'react-native'
import { Gesture } from 'react-native-gesture-handler'

import { bookCurlInput } from '../bookPageTurn'

/** Points a finger moves before it holds the page. */
const DRAG_THRESHOLD = 8
/** A finger still for longer than this is pressing (a verse held), not turning. */
const HOLD = 300

/**
 * On the reader's frame in reading mode: a finger dragging sideways anywhere on the page takes it
 * from the web view and turns the page (BookPageCurl). A tap, a long press, a drag up or down (the
 * introduction's text scrolls) and a second finger stay the page's.
 */
export const useBookCurlGesture = (enabled: boolean) => {
  const touch = useRef<{ x: number; y: number; at: number; active: boolean; held: boolean } | null>(
    null
  )
  const on = useRef(enabled)
  on.current = enabled
  // Made once: a new gesture handed to the detector (the reader re-renders as its page turns)
  // would cancel the finger holding the page.
  const [gesture] = useState(() => makeGesture(touch, on))
  return gesture
}

const makeGesture = (
  touch: { current: { x: number; y: number; at: number; active: boolean; held: boolean } | null },
  on: { current: boolean }
) =>
  Gesture.Pan()
    // The web has no page curl. Merely enabled, the gesture sets `touch-action: none` on the reader's
    // scroller there, and no finger scrolls the text any more (2026-12-24).
    .enabled(Platform.OS !== 'web')
    .runOnJS(true)
    .manualActivation(true)
    .onTouchesDown((event, manager) => {
      const first = event.allTouches[0]
      if (!on.current || event.numberOfTouches > 1 || !first || !bookCurlInput.current) {
        touch.current = null
        manager.fail()
        return
      }
      touch.current = { x: first.x, y: first.y, at: Date.now(), active: false, held: false }
      // The reader may have moved or changed size since the last turn (the sidebar going away).
      bookCurlInput.current.touch?.([first.x, first.y])
    })
    .onTouchesMove((event, manager) => {
      const start = touch.current
      const first = event.allTouches[0]
      // Once it holds the page, the finger is followed by onUpdate.
      if (start?.active) return
      if (!start || !first || event.numberOfTouches > 1) {
        bookCurlInput.current?.release?.()
        return manager.fail()
      }
      const dx = first.x - start.x
      const dy = first.y - start.y
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return
      const input = bookCurlInput.current
      if (Date.now() - start.at > HOLD || Math.abs(dx) <= Math.abs(dy) || !input || input.busy()) {
        input?.release?.()
        return manager.fail()
      }
      start.active = true
      manager.activate()
    })
    .onStart(event => {
      const start = touch.current
      if (!start) return
      start.held =
        bookCurlInput.current?.dragStart([start.x, start.y], [event.x, event.y], event.velocityX) ??
        false
    })
    .onUpdate(event => {
      if (touch.current?.held) bookCurlInput.current?.dragMove([event.x, event.y])
    })
    .onEnd((event, success) => {
      if (!touch.current?.held) return
      if (success) bookCurlInput.current?.dragEnd([event.x, event.y], event.velocityX)
      else bookCurlInput.current?.dragCancel()
    })
    .onTouchesUp(() => bookCurlInput.current?.release?.())
    .onTouchesCancelled(() => bookCurlInput.current?.release?.())
    .onFinalize(() => {
      touch.current = null
      bookCurlInput.current?.release?.()
    })
