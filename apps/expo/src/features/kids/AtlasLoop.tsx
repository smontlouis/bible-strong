import { Image } from 'expo-image'
import { PixelRatio, View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  type SharedValue,
} from 'react-native-reanimated'

import type { Atlas } from './kidsCatalog'
import { loopPicture } from './kidsConfig'
import KidsImage from './KidsImage'

/**
 * A short drawn loop, played by sliding its sheet behind a window one frame wide. The clock is
 * the page's: it stops with the page, and one frame callback serves every loop on screen.
 */
const AtlasLoop = ({
  name,
  source,
  atlas,
  width,
  height,
  clock,
  phase = 0,
  mirrored = false,
}: {
  name: string
  /** The sheet, when it comes with the app. */
  source?: number
  atlas: Atlas
  width: number
  height: number
  /** Seconds since the page opened, while it plays. */
  clock: SharedValue<number>
  phase?: number
  mirrored?: boolean
}) => {
  const [, , frames, columns, fps] = atlas
  // Whole pixels, so a frame never shows the edge of its neighbour.
  const cellWidth = PixelRatio.roundToNearestPixel(width)
  const cellHeight = PixelRatio.roundToNearestPixel(height)
  // The sheet slides when its picture changes, about twelve times a second, not at every frame of
  // the screen: a new transform redraws the view even when it says the same.
  const frame = useDerivedValue(() => Math.floor(clock.get() * fps + phase) % frames)
  const sheet = useAnimatedStyle(() => ({
    transform: [
      { translateX: -(frame.get() % columns) * cellWidth },
      { translateY: -Math.floor(frame.get() / columns) * cellHeight },
    ],
  }))
  return (
    <View
      style={{
        width: cellWidth,
        height: cellHeight,
        overflow: 'hidden',
        transform: [{ scaleX: mirrored ? -1 : 1 }],
      }}
    >
      <Animated.View
        style={[
          {
            width: cellWidth * columns,
            height: cellHeight * Math.ceil(frames / columns),
          },
          sheet,
        ]}
      >
        {source ? (
          <Image source={source} contentFit="fill" accessible={false} style={{ flex: 1 }} />
        ) : (
          <KidsImage
            name={loopPicture(name)}
            contentFit="fill"
            transition={200}
            accessible={false}
            style={{ flex: 1 }}
          />
        )}
      </Animated.View>
    </View>
  )
}

export default AtlasLoop
