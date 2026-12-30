// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useEffect, useState, type ReactNode } from 'react'
import { Platform, View, type ViewStyle } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'

const SETTLE = {
  duration: 200,
  easing: Easing.bezier(0.23, 1, 0.32, 1),
  reduceMotion: ReduceMotion.System,
}

/**
 * A line to slide a finger along, from 0 to 1: the fill stays under the finger, and glides to a
 * value given from elsewhere. A knob, where there is one, grows while it is held.
 */
const PlayerTrack = ({
  value,
  label,
  step,
  height,
  thickness = height,
  color,
  background,
  knob,
  glides = true,
  onMove,
  onEnd,
  style,
  children,
}: {
  value: number
  /** What it sets, for a screen reader. */
  label: string
  /** How far a key or a screen reader moves it. */
  step: number
  /** What a finger can take. */
  height: number
  /** What is drawn. */
  thickness?: number
  color: string
  background: string
  /** The knob's size. */
  knob?: number
  /** Whether a new value is reached little by little: not one that flows by itself. */
  glides?: boolean
  onMove?: (value: number) => void
  onEnd: (value: number) => void
  style?: ViewStyle
  children?: ReactNode
}) => {
  const [width, setWidth] = useState(0)
  const at = useSharedValue(value)
  const held = useSharedValue(false)
  useEffect(() => {
    if (!held.get()) at.set(glides ? withTiming(value, SETTLE) : value)
  }, [value, glides, at, held])

  const follow = (x: number) => {
    'worklet'
    const next = Math.max(0, Math.min(1, x / Math.max(1, width)))
    at.set(next)
    return next
  }
  const slide = Gesture.Pan()
    .minDistance(0)
    .maxPointers(1)
    .onBegin(({ x }) => {
      held.set(true)
      const next = follow(x)
      if (onMove) scheduleOnRN(onMove, next)
    })
    .onUpdate(({ x }) => {
      const next = follow(x)
      if (onMove) scheduleOnRN(onMove, next)
    })
    .onFinalize(() => {
      if (!held.get()) return
      held.set(false)
      scheduleOnRN(onEnd, at.get())
    })

  const fill = useAnimatedStyle(() => ({ transform: [{ translateX: (at.get() - 1) * width }] }))
  const thumb = useAnimatedStyle(() => ({
    transform: [
      { translateX: at.get() * width - (knob ?? 0) / 2 },
      { scale: withTiming(held.get() ? 1.4 : 1, SETTLE) },
    ],
  }))
  const move = (by: number) => onEnd(Math.max(0, Math.min(1, value + by)))
  const keys =
    Platform.OS === 'web'
      ? {
          tabIndex: 0 as const,
          onKeyDown: (event: { key: string; preventDefault: () => void }) => {
            const by = { ArrowLeft: -step, ArrowRight: step }[event.key]
            if (!by) return
            event.preventDefault()
            // The arrows turn the pages too.
            ;(event as unknown as Event).stopPropagation?.()
            move(by)
          },
        }
      : {}
  return (
    <GestureDetector gesture={slide} touchAction="none">
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent }) =>
          move(nativeEvent.actionName === 'increment' ? step : -step)
        }
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        className="web:cursor-pointer"
        style={[{ height, justifyContent: 'center' }, style]}
        {...keys}
      >
        <View
          pointerEvents="none"
          style={{
            height: thickness,
            borderRadius: thickness / 2,
            overflow: 'hidden',
            backgroundColor: background,
          }}
        >
          <Animated.View
            style={[
              { position: 'absolute', inset: 0, backgroundColor: color, opacity: width ? 1 : 0 },
              fill,
            ]}
          />
          {children}
        </View>
        {!!knob && (
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                left: 0,
                width: knob,
                height: knob,
                borderRadius: knob / 2,
                backgroundColor: color,
                borderWidth: 3,
                borderColor: '#fffaf0',
                boxShadow: '0px 1px 4px rgba(58, 35, 11, 0.35)',
                opacity: width ? 1 : 0,
              },
              thumb,
            ]}
          />
        )}
      </View>
    </GestureDetector>
  )
}

export default PlayerTrack
