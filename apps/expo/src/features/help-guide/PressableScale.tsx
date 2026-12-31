import type { ReactNode } from 'react'
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)

/** A tile that gives a little under the finger. */
const PressableScale = ({
  children,
  style,
  ...props
}: Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode
  style?: StyleProp<ViewStyle>
}) => {
  const reduceMotion = useReducedMotion()
  const pressed = useSharedValue(0)
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - 0.03 * pressed.get() }],
  }))
  const settle = (value: number, duration: number) => {
    if (!reduceMotion) pressed.set(withTiming(value, { duration, easing: EASE_OUT }))
  }
  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...props}
      onPressIn={() => settle(1, 120)}
      onPressOut={() => settle(0, 180)}
      style={[style, animatedStyle]}
    >
      {children}
    </AnimatedPressable>
  )
}

export default PressableScale
