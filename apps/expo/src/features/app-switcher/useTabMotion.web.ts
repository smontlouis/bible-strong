import { useLayoutEffect, useRef } from 'react'
import { useAtomValue } from 'jotai/react'
import {
  activeTabIdAtom,
  behindEnlargedAtom,
  readerHeightAtom,
  readerWidthAtom,
  smallTabIdsAtom,
  tabColumnsAtom,
  tabWindowsAtom,
} from '~state/tabs'
import { getColumnFrame, type TabFrame } from '~state/tabWindows'
import { findTabSurface } from './tabPages.web'

type Place = { kind: 'laid' | 'window' | 'small' | 'alone' | 'behind'; frame?: TabFrame }

const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
/** What changes place on screen, with the weight of a panel. */
const EASE_MOVE = 'cubic-bezier(0.32, 0.72, 0, 1)'
const MOVE_MS = 280
const AWAY_MS = 200
const GROWTH = { duration: MOVE_MS, easing: EASE_MOVE }
const BACK_MS = 240
/** Above the windows while it changes place, whatever its level is before and after. */
const MOVING_LEVEL = 26

const findSmallTab = (tabId: string) =>
  document.querySelector<HTMLElement>(`[data-small-tab="${CSS.escape(tabId)}"]`)

/** What brings a frame onto a name at the bottom of the reader. */
const getShrunk = (frame: TabFrame, name: DOMRect, reader: DOMRect) => {
  const x = name.left + name.width / 2 - reader.left - (frame.left + frame.width / 2)
  const y = name.top + name.height / 2 - reader.top - (frame.top + frame.height / 2)
  return `translate(${x}px, ${y}px) scale(${Math.max(0.2, name.width / frame.width)})`
}

/** What opens a Tab from the place it had over the whole reader: its text is laid out only once. */
const getGrowth = (from: TabFrame, to: TabFrame) => {
  const right = to.width - from.left - from.width
  const bottom = to.height - from.top - from.height
  const inset = [from.top, right, bottom, from.left].map(side => `${side}px`).join(' ')
  return { clipPath: [`inset(${inset} round 12px)`, 'inset(0px round 12px)'] }
}

/**
 * The way a Tab takes between its column, its window and its name: lifted, it glides to where it
 * floats while the others take its room; put away, it goes down into its name and comes back from
 * it. Only the transform and the opacity move: the text is never laid out along the way.
 */
export const useTabMotion = (readerRef: { current: HTMLElement | null }) => {
  const columns = useAtomValue(tabColumnsAtom)
  const windows = useAtomValue(tabWindowsAtom)
  const smallTabIds = useAtomValue(smallTabIdsAtom)
  const behindTabIds = useAtomValue(behindEnlargedAtom)
  const activeTabId = useAtomValue(activeTabIdAtom)
  const width = useAtomValue(readerWidthAtom)
  const height = useAtomValue(readerHeightAtom)
  const formerRef = useRef(new Map<string, Place>())
  /** Where the name of a Tab stood: it is gone once the Tab is back. */
  const namesRef = useRef(new Map<string, DOMRect>())

  useLayoutEffect(() => {
    const former = formerRef.current
    const places = new Map<string, Place>()
    for (const column of columns ?? []) {
      places.set(column.tabId, {
        kind: 'laid',
        frame: getColumnFrame(column, { width, height }),
      })
    }
    if (behindTabIds.length) {
      places.set(activeTabId, { kind: 'alone', frame: { left: 0, top: 0, width, height } })
      for (const tabId of behindTabIds) places.set(tabId, { kind: 'behind' })
    }
    for (const { tabId, frame } of windows) places.set(tabId, { kind: 'window', frame })
    for (const tabId of smallTabIds) {
      places.set(tabId, { kind: 'small', frame: former.get(tabId)?.frame })
    }
    formerRef.current = places
    const formerNames = namesRef.current
    namesRef.current = new Map(
      smallTabIds.flatMap(tabId => {
        const name = findSmallTab(tabId)
        return name ? [[tabId, name.getBoundingClientRect()] as const] : []
      })
    )

    const reader = readerRef.current?.getBoundingClientRect()
    const changes = [...places].filter(([tabId, { kind }]) => {
      const before = former.get(tabId)
      return before && before.kind !== kind
    })
    if (!reader?.width || !changes.length) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    for (const [tabId, place] of changes) {
      const before = former.get(tabId)!
      const surface = findTabSurface(tabId)
      if (!surface || !place.frame) continue
      const zIndex = MOVING_LEVEL
      if (place.kind === 'alone') {
        if (before.frame) surface.animate(getGrowth(before.frame, place.frame), GROWTH)
      } else if (before.kind === 'behind') {
        surface.animate({ opacity: [0, 1] }, { duration: BACK_MS, easing: EASE_OUT })
      } else if (place.kind === 'small') {
        const name = namesRef.current.get(tabId)
        if (!name) continue
        surface.animate(
          [
            { zIndex, transform: 'none', opacity: 1 },
            { zIndex, opacity: 0.9, offset: 0.4 },
            { zIndex, transform: getShrunk(place.frame, name, reader), opacity: 0 },
          ],
          { duration: AWAY_MS, easing: EASE_OUT }
        )
        findSmallTab(tabId)?.animate(
          [
            { transform: 'scale(0.9)', opacity: 0 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: AWAY_MS, delay: 60, easing: EASE_OUT, fill: 'backwards' }
        )
      } else if (before.kind === 'small') {
        const name = formerNames.get(tabId)
        if (!name) continue
        surface.animate(
          [
            { zIndex, transform: getShrunk(place.frame, name, reader), opacity: 0 },
            { zIndex, opacity: 1, offset: 0.4 },
            { zIndex, transform: 'none', opacity: 1 },
          ],
          { duration: BACK_MS, easing: EASE_OUT }
        )
      } else if (before.frame) {
        const x = before.frame.left - place.frame.left
        const y = before.frame.top - place.frame.top
        surface.animate(
          [
            { zIndex, transform: `translate(${x}px, ${y}px)` },
            { zIndex, transform: 'none' },
          ],
          { duration: MOVE_MS, easing: EASE_MOVE }
        )
      }
    }
    if (places.get(activeTabId)?.kind === 'alone') {
      behindTabIds.forEach((tabId, index) =>
        findSmallTab(tabId)?.animate(
          [
            { transform: 'scale(0.9)', opacity: 0 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: AWAY_MS, delay: 80 + index * 40, easing: EASE_OUT, fill: 'backwards' }
        )
      )
    }
    // The columns that stay take the room left, or make some, from where they were.
    for (const [tabId, place] of places) {
      const before = former.get(tabId)
      if (place.kind !== 'laid' || before?.kind !== 'laid' || !before.frame || !place.frame)
        continue
      const x = before.frame.left - place.frame.left
      const y = before.frame.top - place.frame.top
      if (!x && !y) continue
      findTabSurface(tabId)?.animate(
        [{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }],
        { duration: MOVE_MS, easing: EASE_MOVE }
      )
    }
  }, [columns, windows, smallTabIds, behindTabIds, activeTabId, width, height, readerRef])
}
