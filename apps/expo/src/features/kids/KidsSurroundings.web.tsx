import { View } from 'react-native'

import KidsSlice from './KidsSlice'
import type { KidsSurroundingsProps } from './KidsSurroundings'

const BLUR = 9
/** What a blur takes from around a picture. */
const MARGIN = 3 * BLUR

/**
 * The land beside the path, as in the apps. The browser blurs a whole row at once, with a little
 * of the rows around it: a picture blurred alone fades out at its edges, and a line would show.
 */
const KidsSurroundings = ({ slices, width, side, near }: KidsSurroundingsProps) => {
  const reach = Math.ceil((side + MARGIN) / width)
  const tiles = Array.from({ length: 2 * reach + 1 }, (_, index) => index - reach)
  return slices.map(({ index, y, height }) => (
    <View
      key={index}
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: -side,
        right: -side,
        top: y,
        height: height + 1,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          position: 'absolute',
          inset: -MARGIN,
          overflow: 'hidden',
          filter: `blur(${BLUR}px)`,
        }}
      >
        {tiles
          // Behind the painting it is always there, as the small path is on a narrow page.
          .filter(tile => !tile || near(y, y + height))
          .map(tile => (
            <View
              key={tile}
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: MARGIN + side + tile * width,
                width,
                transform: [{ scaleX: tile % 2 ? -1 : 1 }],
              }}
            >
              {slices.slice(Math.max(0, index - 1), index + 2).map(slice => (
                <KidsSlice
                  key={slice.index}
                  index={slice.index}
                  y={slice.y - y + MARGIN}
                  height={slice.height}
                  low
                />
              ))}
            </View>
          ))}
      </View>
    </View>
  ))
}

export default KidsSurroundings
