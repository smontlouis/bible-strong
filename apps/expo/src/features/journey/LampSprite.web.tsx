import { Image, View } from 'react-native'

import { LAMP_FRAMES, LAMP_SHEETS } from './lampSprites'
import type { LampStatus } from './streak'

/**
 * On the Web the painted lamp stays still: the first frame of its sheet, in the same round, and
 * without the glow of a burning lamp.
 */
const LampSprite = ({
  status,
  size,
  rim,
}: {
  status: LampStatus
  size: number
  rim: string
  glow?: boolean
}) => (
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

export default LampSprite
