// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import Animated, { cubicBezier } from 'react-native-reanimated'

import type { Bar } from './sentenceBars'

/** The light goes a little past the letters, and leaves a thread of paper between two lines. */
const PAST = 5
const APART = 1.5
const COMING = 260
const LEAVING = 380

const Light = ({ bars, color, lit }: { bars: Bar[]; color: string; lit: boolean }) => {
  const [here, setHere] = useState(false)
  useEffect(() => setHere(true), [])
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        inset: 0,
        opacity: here && lit ? 1 : 0,
        transitionProperty: 'opacity',
        transitionDuration: lit ? COMING : LEAVING,
        transitionTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
      }}
    >
      {bars.map(({ left, top, width, height }) => (
        <View
          key={top}
          style={{
            position: 'absolute',
            left: left - PAST,
            top: top + APART,
            width: width + 2 * PAST,
            height: height - 2 * APART,
            borderRadius: 10,
            borderCurve: 'continuous',
            backgroundColor: color,
          }}
        />
      ))}
    </Animated.View>
  )
}

/** The light behind the sentence being told: it fades in there while the one before fades out. */
const SentenceLight = ({ bars, color }: { bars: Bar[]; color: string }) => {
  const place = bars.length ? JSON.stringify(bars) : ''
  const [lights, setLights] = useState<{ id: number; place: string; bars: Bar[] }[]>([])
  const last = lights.at(-1)
  if (place !== (last?.place ?? ''))
    setLights([...lights.slice(-2), { id: (last?.id ?? 0) + 1, place, bars }])
  return lights.map(light => (
    <Light key={light.id} bars={light.bars} color={color} lit={light === last} />
  ))
}

export default SentenceLight
