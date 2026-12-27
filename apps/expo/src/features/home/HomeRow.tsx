import type { ReactNode } from 'react'
import HorizontalControlScrollView from '~common/HorizontalControlScrollView'
import { HOME_GUTTER, useHomeLayout } from './homeLayout'

/**
 * A row of the home that scrolls sideways. It runs to the edge of the screen, under the column an
 * iPhone Duo folded keeps for its clock and camera, and its last card still stops short of it.
 */
const HomeRow = ({
  label,
  gap = 12,
  paddingTop,
  children,
}: {
  label?: string
  gap?: number
  paddingTop?: number
  children: ReactNode
}) => {
  const { bleed } = useHomeLayout()
  return (
    <HorizontalControlScrollView
      horizontal
      accessibilityLabel={label}
      showsHorizontalScrollIndicator={false}
      style={{ overflow: 'visible', marginRight: -bleed }}
      contentContainerStyle={{
        paddingLeft: HOME_GUTTER,
        paddingRight: HOME_GUTTER + bleed,
        paddingTop,
        gap,
      }}
    >
      {children}
    </HorizontalControlScrollView>
  )
}

export default HomeRow
