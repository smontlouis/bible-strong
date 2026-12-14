import { Image, View } from 'react-native'

import { LAMP_FRAMES, LAMP_SHEETS } from './lampSprites'
import type { LampStatus } from './streak'

/**
 * The painted lamp held still: the first frame of its sheet, in the same round as LampSprite,
 * drawn by views. The home of « Mon parcours » shows it, as a Skia picture there kept the next
 * page's Skia pictures from drawing at night; the Web shows it in place of the animation.
 */
const LampStill = ({ status, size, rim }: { status: LampStatus; size: number; rim: string }) => (
  <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden' }}>
    <Image
      source={LAMP_SHEETS[status]}
      style={{ position: 'absolute', left: 0, top: 0, width: size * LAMP_FRAMES, height: size }}
    />
    <View
      style={{
        position: 'absolute',
        inset: 0,
        borderRadius: size / 2,
        borderWidth: 1,
        borderColor: rim,
      }}
    />
  </View>
)

export default LampStill
