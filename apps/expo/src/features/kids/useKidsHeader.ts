import { useEffect } from 'react'
import { useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useLeftInsetToClear, useRightInsetToClear } from '~common/ui/Box'
import { useHeaderRowPadding } from '~features/app-switcher/workspaceHeaderInset'
import { HEADER_HEIGHT } from '~features/app-switcher/utils/constants'
import { useTopBarArea } from '~helpers/useTopBarArea'

const SIDE = 14

/** Its buttons are about as tall as the Bible header's, so the row keeps air above and below. */
export const HEADER_BUTTON = 34

type Room = {
  top: number
  left: number
  right: number
  rowLeft: number
  rowRight: number
  /** The widest of the safe area's sides: what a book lying in the middle keeps free. */
  side: number
}

// The room last seen in each window size with the status bar on screen.
const rooms = new Map<string, Room>()

/**
 * The room the status bar and the camera take. A story hides the status bar (useStoryBars), and an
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
    side: Math.max(insets.left, insets.right),
  }
  const turned = rooms.get(`${height}x${width}`)
  const room = seen
    ? now
    : (rooms.get(pose) ??
      // Turned during a story to a side never seen with the status bar: its column follows.
      (turned ? { ...now, side: Math.max(turned.side, turned.top) } : now))
  useEffect(() => {
    if (seen) rooms.set(pose, now)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seen, pose, now.top, now.left, now.right, now.rowLeft, now.rowRight, now.side])
  return room
}

/**
 * The row of round buttons at the top of a page of the section, where the Bible's header stands:
 * against the safe area, beside the status bar of an open iPhone Duo, clear of the sidebar button
 * and of a camera on the side. The pictures run under it.
 */
export function useKidsHeader() {
  const { top, left, right, rowLeft, rowRight, side } = useRoom()
  return {
    top,
    /** Where the content of the page may start. */
    bottom: top + HEADER_HEIGHT,
    /** What the sides hide of the page: its words stay out of it. */
    left,
    right,
    side,
    style: {
      position: 'absolute',
      left: 0,
      right: 0,
      top,
      height: HEADER_HEIGHT,
      flexDirection: 'row',
      alignItems: 'center',
      paddingLeft: Math.max(SIDE, rowLeft, left),
      paddingRight: Math.max(SIDE, rowRight, right),
    } as const,
  }
}
