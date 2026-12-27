import { useEffect } from 'react'
import { useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useLeftInsetToClear, useRightInsetToClear } from '~common/ui/Box'
import { useHeaderRowPadding } from '~features/app-switcher/workspaceHeaderInset'
import { HEADER_HEIGHT } from '~features/app-switcher/utils/constants'
import { useTopBarArea } from '~helpers/useTopBarArea'

const SIDE = 14
/** Where iOS keeps its own buttons, which the raised row stands in for. */
const RAISED_SIDE = 20

/** Its buttons are about as tall as the Bible header's, so the row keeps air above and below. */
export const PAGE_BAR_BUTTON = 34

type Room = {
  top: number
  left: number
  right: number
  rowLeft: number
  rowRight: number
}

// The room last seen in each window size with the status bar on screen.
const rooms = new Map<string, Room>()

/**
 * The room the status bar and the camera take. A page read full screen hides it (useFullScreenBars), and an
 * iPhone Duo's safe area then loses its room on every side: the one remembered stands, so that no
 * page moves when the bar goes or comes back.
 */
const useRoom = (): Room => {
  const insets = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const { top } = useTopBarArea()
  const row = useHeaderRowPadding()
  const left = useLeftInsetToClear()
  const right = useRightInsetToClear()
  const pose = `${width}x${height}`
  const seen = insets.top > 0 || insets.left > 0 || insets.right > 0
  const now = {
    top,
    left,
    right,
    rowLeft: row.paddingLeft,
    rowRight: row.paddingRight,
  }
  const room = seen ? now : (rooms.get(pose) ?? now)
  useEffect(() => {
    if (seen) rooms.set(pose, now)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seen, pose, now.top, now.left, now.right, now.rowLeft, now.rowRight])
  return room
}

// The least the sides of the safe area ever took in each window size: with no status bar.
const bareSides = new Map<string, { left: number; right: number }>()

/**
 * What the screen itself hides on its sides: a notch, whether the status bar shows or not. A page
 * under the status bar keeps only this free, and does not move when the bar comes back.
 */
export const useBareInsets = () => {
  const { left, right } = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const pose = `${width}x${height}`
  const known = bareSides.get(pose)
  const least = {
    left: Math.min(left, known?.left ?? left),
    right: Math.min(right, known?.right ?? right),
  }
  useEffect(() => {
    bareSides.set(pose, least)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pose, least.left, least.right])
  return least
}

/**
 * The row of round buttons at the top of a page read full screen, where the Bible's header stands:
 * against the safe area, beside the status bar of an open iPhone Duo, clear of the sidebar button
 * and of a camera on the side. The pictures run under it.
 */
export function usePageBarRoom() {
  const { top, left, right, rowLeft, rowRight } = useRoom()
  const raised = rowRight > 0
  return {
    top,
    /** Where the content of the page may start. */
    bottom: top + HEADER_HEIGHT,
    /** What the sides hide of the page: its words stay out of it. */
    left,
    right,
    /** On an iPhone Duo open and upright: the row stands beside the status bar, not under it. */
    raised,
    style: {
      position: 'absolute',
      left: 0,
      right: 0,
      top,
      height: HEADER_HEIGHT,
      flexDirection: 'row',
      alignItems: 'center',
      paddingLeft: Math.max(raised ? RAISED_SIDE : SIDE, rowLeft, left),
      paddingRight: Math.max(SIDE, rowRight, right),
    } as const,
  }
}
