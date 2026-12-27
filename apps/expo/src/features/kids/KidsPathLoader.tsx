// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { ActivityIndicator } from 'react-native'
import Animated, {
  useAnimatedStyle,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'

import { cardShadow, KIDS } from './kidsTheme'

const SIZE = 56

/**
 * A small wheel, still in the middle of the screen, while the path on show is being mounted. It is
 * always there, unseen: mounted on demand, it would come as late as the path. A short wait shows nothing.
 */
const KidsPathLoader = ({ waiting }: { waiting: SharedValue<boolean> }) => {
  const style = useAnimatedStyle(() => ({
    opacity: waiting.get()
      ? withDelay(120, withTiming(1, { duration: 140 }))
      : withTiming(0, { duration: 200 }),
  }))
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: SIZE,
          height: SIZE,
          marginLeft: -SIZE / 2,
          marginTop: -SIZE / 2,
          borderRadius: SIZE / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: KIDS.paper,
          boxShadow: cardShadow,
        },
        style,
      ]}
    >
      <ActivityIndicator color={KIDS.orange} />
    </Animated.View>
  )
}

export default KidsPathLoader
