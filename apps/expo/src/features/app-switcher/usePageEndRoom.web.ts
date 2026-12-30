import { useCornerLift } from './useCornerLift'
import { useResponsiveWorkspace } from './utils/useResponsiveWorkspace'

const WIDE_END_ROOM = 24

/**
 * A page ends a line under its text, or clear of Strobi's bubble where it stands in the window's
 * corner. Never more than what the page asks for on a phone.
 */
export const usePageEndRoom = (room: number) => {
  const isWide = useResponsiveWorkspace()
  const cornerLift = useCornerLift()
  return isWide ? Math.min(room, WIDE_END_ROOM + cornerLift) : room
}
