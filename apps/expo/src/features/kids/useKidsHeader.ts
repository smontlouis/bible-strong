import { useLeftInsetToClear, useRightInsetToClear } from '~common/ui/Box'
import { useHeaderRowPadding } from '~features/app-switcher/workspaceHeaderInset'
import { HEADER_HEIGHT } from '~features/app-switcher/utils/constants'
import { useTopBarArea } from '~helpers/useTopBarArea'

const SIDE = 14

/** Its buttons are about as tall as the Bible header's, so the row keeps air above and below. */
export const HEADER_BUTTON = 34

/**
 * The row of round buttons at the top of a page of the section, where the Bible's header stands:
 * against the safe area, beside the status bar of an open iPhone Duo, clear of the sidebar button
 * and of a camera on the side. The pictures run under it.
 */
export function useKidsHeader() {
  const { top } = useTopBarArea()
  const row = useHeaderRowPadding()
  const left = useLeftInsetToClear()
  const right = useRightInsetToClear()
  return {
    top,
    /** Where the content of the page may start. */
    bottom: top + HEADER_HEIGHT,
    /** What the sides hide of the page: its words stay out of it. */
    left,
    right,
    style: {
      position: 'absolute',
      left: 0,
      right: 0,
      top,
      height: HEADER_HEIGHT,
      flexDirection: 'row',
      alignItems: 'center',
      paddingLeft: Math.max(SIDE, row.paddingLeft, left),
      paddingRight: Math.max(SIDE, row.paddingRight, right),
    } as const,
  }
}
