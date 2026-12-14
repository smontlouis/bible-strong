import {
  Canvas,
  Circle,
  Group,
  Image,
  RadialGradient,
  rect,
  rrect,
  useImage,
  vec,
} from '@shopify/react-native-skia'
import { useIsFocused } from 'expo-router'
import { useEffect, useState } from 'react'
import { AppState, View } from 'react-native'
import {
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated'

import { LAMP_FPS, LAMP_FRAMES, LAMP_SHEETS } from './lampSprites'
import type { LampStatus } from './streak'
import { useSkiaRedrawKey } from './useSkiaRedrawKey'

/** How far the glow reaches past the round, as a share of its size: inside a card's padding. */
const GLOW_REACH = 0.22
/** A warm amber, the light of a flame, the same by day and by night. */
const GLOW_COLOR = [255, 168, 64] as const
const glowColor = (alpha: number) =>
  `rgba(${GLOW_COLOR[0]}, ${GLOW_COLOR[1]}, ${GLOW_COLOR[2]}, ${alpha})`

/**
 * The painted lamp of « Série » in a round with a thin rim. The UI thread steps through the
 * state's sheet at ten frames a second; only a new frame redraws the canvas. It holds the first
 * frame when motion is reduced, and stops while the screen is covered or the app is away.
 * With `glow`, a burning lamp casts a warm light around its round that breathes and flickers
 * like a flame, slow and uneven; it holds still when motion is reduced.
 */
const LampSprite = ({
  status,
  size,
  rim,
  glow = false,
}: {
  status: LampStatus
  size: number
  rim: string
  glow?: boolean
}) => {
  const sheet = useImage(LAMP_SHEETS[status])
  const reduced = useReducedMotion()
  // Drawn again once the screen has arrived: see useSkiaRedrawKey.
  const redrawKey = useSkiaRedrawKey()
  const focused = useIsFocused()
  const [active, setActive] = useState(AppState.currentState === 'active')
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setActive(state === 'active'))
    return () => subscription.remove()
  }, [])

  const frame = useSharedValue(0)
  const burning = glow && status !== 'out'
  // From 0 to 1: how strong the flame's light is at this instant.
  const flame = useSharedValue(0.7)
  const clock = useFrameCallback(({ timeSinceFirstFrame }) => {
    'worklet'
    const next = Math.floor(timeSinceFirstFrame / (1000 / LAMP_FPS)) % LAMP_FRAMES
    if (next !== frame.get()) frame.set(next)
    if (!burning) return
    // Three waves of unrelated lengths: a slow breath (about 2.6 s and 1.7 s) and a faint quiver.
    const t = timeSinceFirstFrame / 1000
    const breath =
      0.5 * Math.sin((t * 2 * Math.PI) / 2.6) +
      0.3 * Math.sin((t * 2 * Math.PI) / 1.7 + 1.3) +
      0.2 * Math.sin((t * 2 * Math.PI) / 0.43 + 2.1)
    flame.set(0.7 + 0.3 * breath)
  }, false)
  const running = focused && active && !reduced && !!sheet
  useEffect(() => {
    clock.setActive(running)
    if (reduced) {
      frame.set(0)
      flame.set(0.7)
    }
  }, [clock, running, reduced, frame, flame])

  const x = useDerivedValue(() => -frame.get() * size)
  const radius = size / 2

  const reach = Math.round(size * GLOW_REACH)
  const glowSize = size + 2 * reach
  const center = glowSize / 2
  const outer = radius + reach
  const glowOpacity = useDerivedValue(() => 0.55 + 0.45 * flame.get())
  const glowRadius = useDerivedValue(() => radius + reach * (0.72 + 0.28 * flame.get()))

  return (
    <View style={{ width: size, height: size }}>
      {burning && (
        <Canvas
          key={`glow-${redrawKey}`}
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: -reach,
            top: -reach,
            width: glowSize,
            height: glowSize,
          }}
        >
          <Group opacity={glowOpacity}>
            <Circle cx={center} cy={center} r={glowRadius}>
              <RadialGradient
                c={vec(center, center)}
                r={outer}
                colors={[glowColor(0.6), glowColor(0.6), glowColor(0.22), glowColor(0)]}
                positions={[0, radius / outer, (radius + reach * 0.45) / outer, 1]}
              />
            </Circle>
          </Group>
        </Canvas>
      )}
      <Canvas key={redrawKey} style={{ width: size, height: size }}>
        <Group clip={rrect(rect(0, 0, size, size), radius, radius)}>
          <Image image={sheet} x={x} y={0} width={size * LAMP_FRAMES} height={size} fit="fill" />
        </Group>
        <Circle
          cx={radius}
          cy={radius}
          r={radius - 0.5}
          style="stroke"
          strokeWidth={1}
          color={rim}
        />
      </Canvas>
    </View>
  )
}

export default LampSprite
