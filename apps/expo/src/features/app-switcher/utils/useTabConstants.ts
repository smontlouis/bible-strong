import { useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { radii } from '~common/ui/surfaces'

const useTabConstants = () => {
  const { height: HEIGHT, width: WIDTH } = useWindowDimensions()
  const IS_LARGE_SCREEN = WIDTH > 600
  const TABS_PER_ROW = IS_LARGE_SCREEN ? 4 : 2
  const SCREEN_MARGIN = 20
  const GAP = 20
  const TEXTBOX_HEIGHT = 20
  const HEIGHT_REDUCER_COEFFICIENT = IS_LARGE_SCREEN ? 1 : 0.7
  const insets = useSafeAreaInsets()
  // The grid keeps clear of a side safe area (a folded iPhone Duo's camera column, a phone in
  // landscape): the previews share the width between them.
  const GRID_WIDTH = WIDTH - insets.left - insets.right
  const TAB_PREVIEW_WIDTH =
    (GRID_WIDTH - SCREEN_MARGIN * 2 - (TABS_PER_ROW - 1) * GAP) / TABS_PER_ROW
  const TAB_PREVIEW_HEIGHT = ((TAB_PREVIEW_WIDTH * HEIGHT) / WIDTH) * HEIGHT_REDUCER_COEFFICIENT
  const TAB_BORDER_RADIUS = radii.card
  const STATUS_BAR_HEIGHT = insets.top

  return {
    TABS_PER_ROW,
    SCREEN_MARGIN,
    GAP,
    TAB_PREVIEW_WIDTH,
    TAB_PREVIEW_HEIGHT,
    TAB_BORDER_RADIUS,
    WIDTH,
    HEIGHT,
    TEXTBOX_HEIGHT,
    STATUS_BAR_HEIGHT,
    IS_LARGE_SCREEN,
  }
}

export default useTabConstants
