import MaskedView from '@react-native-masked-view/masked-view'
import { LinearGradient } from 'expo-linear-gradient'
import { Platform, View } from 'react-native'

import type { KidsPathLayout } from './kidsPathLayout'
import KidsSlice from './KidsSlice'

export type KidsSurroundingsProps = {
  slices: KidsPathLayout['slices']
  /** The width of the painting. */
  width: number
  /** What is left of the page on each side of it. */
  side: number
  near: (top: number, bottom: number) => boolean
}

/** Android counts it in the points of the small picture, and blurs more for as much. */
const BLUR = Platform.OS === 'android' ? 4 : 9
/** How far a slice melts into the next one. */
const SEAM = 80

/**
 * On a page wider than the painting, the land goes on beside it, out of focus: the same slices,
 * every other one turned over like a page so that their edges meet.
 *
 * Each picture is blurred alone, so two that follow each other no longer end on the same colours:
 * the one above goes on over the next, turned upside down, and melts into it.
 */
const KidsSurroundings = ({ slices, width, side, near }: KidsSurroundingsProps) => {
  const reach = Math.ceil(side / width)
  const tiles = Array.from({ length: 2 * reach + 1 }, (_, index) => index - reach)
  return slices.map(({ index, y, height }) => {
    const shown = near(y, y + height)
    const above = slices[index - 1]
    // Behind the painting it is always there, as the small path is on a narrow page.
    const row = (slice: { index: number; height: number }, upsideDown = false) =>
      tiles
        .filter(tile => !tile || shown)
        .map(tile => (
          <View
            key={tile}
            style={{
              position: 'absolute',
              top: 0,
              height: slice.height,
              left: side + tile * width,
              width,
              transform: [{ scaleX: tile % 2 ? -1 : 1 }, { scaleY: upsideDown ? -1 : 1 }],
            }}
          >
            <KidsSlice index={slice.index} y={0} height={slice.height} low blur={BLUR} />
          </View>
        ))
    return (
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
        {row({ index, height })}
        {above && shown && (
          <MaskedView
            style={{ position: 'absolute', top: 0, left: 0, right: 0, height: SEAM }}
            maskElement={<LinearGradient colors={['#000', 'transparent']} style={{ flex: 1 }} />}
          >
            <View style={{ flex: 1, overflow: 'hidden' }}>{row(above, true)}</View>
          </MaskedView>
        )}
      </View>
    )
  })
}

export default KidsSurroundings
