import { useEffect } from 'react'
import {
  createAnimatedComponent,
  Easing,
  ReduceMotion,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'

const AnimatedPath = createAnimatedComponent(Path)

/** Two bars, then the two halves of a triangle: x and y of each half's four corners. */
const BARS = [
  8.4, 7.2, 8.4, 7.2, 8.4, 16.8, 8.4, 16.8, 15.6, 7.2, 15.6, 7.2, 15.6, 16.8, 15.6, 16.8,
]
const TRIANGLE = [9.2, 7, 13.1, 9.5, 13.1, 14.5, 9.2, 17, 13.1, 9.5, 17, 12, 17, 12, 13.1, 14.5]

const outline = (amount: number) => {
  'worklet'
  let d = ''
  for (let i = 0; i < BARS.length; i += 2) {
    const x = BARS[i] + (TRIANGLE[i] - BARS[i]) * amount
    const y = BARS[i + 1] + (TRIANGLE[i + 1] - BARS[i + 1]) * amount
    d += `${i % 8 === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`
    if (i % 8 === 6) d += 'Z'
  }
  return d
}

/** The two bars of a pause, which become the triangle of a reading that waits. */
const PlayPause = ({ paused, size, color }: { paused: boolean; size: number; color: string }) => {
  const amount = useSharedValue(paused ? 1 : 0)
  useEffect(() => {
    amount.set(
      withTiming(paused ? 1 : 0, {
        duration: 220,
        easing: Easing.bezier(0.77, 0, 0.175, 1),
        reduceMotion: ReduceMotion.System,
      })
    )
  }, [paused, amount])
  const props = useAnimatedProps(() => ({ d: outline(amount.get()) }))
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <AnimatedPath
        animatedProps={props}
        fill={color}
        stroke={color}
        strokeWidth={4.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default PlayPause
