import * as Haptics from 'expo-haptics'
import { useEffect, useState, type ReactNode } from 'react'
import { Platform, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import Box from '~common/ui/Box'
import Text from '~common/ui/Text'

/** Where the first and last stops sit from the edges: room for their words, centred on them. */
const INSET = 36
const TRACK = 28
const THUMB = 36
/** The bubble's own box, wider than the bubble, so that it centres itself over the thumb. */
const BUBBLE_BOX = 200
const LABEL_BOX = 96
/** From the top: the bubble, then the track, then the words. */
const TRACK_TOP = 74
const LABELS_TOP = 112
const HEIGHT = 150

/**
 * A thick track of a few stops, with a bubble over the thumb that says what the stop gives: the
 * thumb follows the finger, then settles on the nearest stop with a spring. A tap anywhere, on
 * the track or on a stop's word, slides the thumb to the nearest stop; each new stop gives a light
 * tick. One adjustable control to a screen reader, moved with the arrow keys on the Web.
 */
export const SpeedSlider = ({
  stops,
  index,
  onChange,
  label,
  bubble,
}: {
  stops: readonly string[]
  index: number
  onChange: (index: number) => void
  /** What the control sets, for a screen reader. */
  label: string
  /** What the chosen stop gives, shown in the bubble over the thumb. */
  bubble?: ReactNode
}) => {
  const reducedMotion = useReducedMotion()
  const [width, setWidth] = useState(0)
  const last = stops.length - 1
  const span = Math.max(1, width - INSET * 2)
  // Where the thumb is, from 0 (first stop) to 1 (last).
  const position = useSharedValue(index / last)
  const dragging = useSharedValue(false)
  const current = useSharedValue(index)

  const settleTo = (to: number) => {
    'worklet'
    return reducedMotion ? withTiming(to, { duration: 0 }) : withSpring(to)
  }

  useEffect(() => {
    current.set(index)
    if (!dragging.get()) position.set(settleTo(index / last))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, last])

  const pick = (next: number) => {
    const bounded = Math.max(0, Math.min(last, next))
    if (bounded === index) return
    if (Platform.OS !== 'web') void Haptics.selectionAsync()
    onChange(bounded)
  }

  const nearestTo = (x: number) => {
    'worklet'
    const at = Math.max(0, Math.min(1, (x - INSET) / span))
    return { at, nearest: Math.round(at * last) }
  }

  // A tap picks the nearest stop and the thumb slides there; a drag moves the thumb with the
  // finger, then lets it settle on the nearest stop.
  const tap = Gesture.Tap().onEnd((event, success) => {
    if (!success) return
    const { nearest } = nearestTo(event.x)
    current.set(nearest)
    position.set(settleTo(nearest / last))
    scheduleOnRN(pick, nearest)
  })
  const pan = Gesture.Pan()
    .activeOffsetX([-6, 6])
    .onStart(() => dragging.set(true))
    .onUpdate(event => {
      const { at, nearest } = nearestTo(event.x)
      position.set(at)
      if (nearest !== current.get()) {
        current.set(nearest)
        scheduleOnRN(pick, nearest)
      }
    })
    .onFinalize(() => {
      if (!dragging.get()) return
      dragging.set(false)
      position.set(settleTo(current.get() / last))
    })
  const gesture = Gesture.Race(pan, tap)

  const fill = useAnimatedStyle(() => ({ width: position.get() * span + TRACK }))
  const thumb = useAnimatedStyle(() => ({
    transform: [
      { translateX: INSET + position.get() * span - THUMB / 2 },
      { scale: withTiming(dragging.get() ? 1.1 : 1, { duration: 160 }) },
    ],
  }))
  const follower = useAnimatedStyle(() => ({
    transform: [{ translateX: INSET + position.get() * span - BUBBLE_BOX / 2 }],
  }))

  const keys =
    Platform.OS === 'web'
      ? {
          tabIndex: 0 as const,
          onKeyDown: (event: { key: string; preventDefault: () => void }) => {
            if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
              event.preventDefault()
              pick(index - 1)
            }
            if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
              event.preventDefault()
              pick(index + 1)
            }
          },
        }
      : {}

  return (
    <GestureDetector gesture={gesture}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: stops[index] }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={event =>
          pick(index + (event.nativeEvent.actionName === 'increment' ? 1 : -1))
        }
        onLayout={event => setWidth(event.nativeEvent.layout.width)}
        className="w-full max-w-[280px] self-center rounded-[16px] web:cursor-pointer web:outline-none web:focus-visible:outline-2 web:focus-visible:outline-primary"
        style={{ height: HEIGHT }}
        {...keys}
      >
        {width > 0 && (
          <>
            {!!bubble && (
              <Animated.View
                pointerEvents="none"
                className="absolute top-0 left-0 items-center"
                style={[{ width: BUBBLE_BOX }, follower]}
              >
                <Box className="flex-row items-end gap-[4px] rounded-[16px] bg-default px-[14px] py-[4px]">
                  {bubble}
                </Box>
                <Box className="w-[12px] h-[12px] bg-default rotate-45 mt-[-7px]" />
              </Animated.View>
            )}
            <Box
              className="absolute rounded-full bg-light-primary overflow-hidden"
              style={{
                top: TRACK_TOP,
                left: INSET - TRACK / 2,
                right: INSET - TRACK / 2,
                height: TRACK,
              }}
            >
              <Animated.View className="h-full rounded-full bg-primary" style={fill} />
            </Box>
            <Animated.View
              pointerEvents="none"
              className="absolute left-0 rounded-full bg-white"
              style={[
                {
                  top: TRACK_TOP - (THUMB - TRACK) / 2,
                  width: THUMB,
                  height: THUMB,
                  boxShadow: '0 3px 10px rgba(16,27,53,0.22)',
                },
                thumb,
              ]}
            />
            {stops.map((stop, stopIndex) => (
              <Box
                key={stop}
                pointerEvents="none"
                className="absolute h-[36px] items-center justify-center"
                style={{
                  top: LABELS_TOP,
                  width: LABEL_BOX,
                  left: INSET + (stopIndex / last) * span - LABEL_BOX / 2,
                }}
              >
                <Text
                  className={
                    stopIndex === index
                      ? 'text-link font-bold text-[15px]'
                      : 'text-grey font-medium text-[15px]'
                  }
                >
                  {stop}
                </Text>
              </Box>
            ))}
          </>
        )}
      </View>
    </GestureDetector>
  )
}
