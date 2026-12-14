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

/**
 * The glow of a burning lamp, every setting in one place. `flame` goes from about 0.4 to 1 and
 * back as the waves add up; the opacity and the radius follow it between their bounds.
 */
const GLOW = {
  /** How far the glow reaches past the round, as a share of its size: inside a card's padding. */
  reach: 0.22,
  /** A warm amber, the light of a flame, the same by day and by night (red, green, blue). */
  color: [255, 168, 64] as const,
  /** The alpha at the round's rim, half-way out, and at the edge. */
  alpha: { rim: 0.6, middle: 0.22, edge: 0 },
  /** Where « half-way out » sits, as a share of the reach. */
  middle: 0.45,
  /** The whole glow's opacity at the weakest and the strongest of the flame. */
  opacity: { min: 0.55, max: 1 },
  /** The glow's radius past the round, as a share of the reach, weakest and strongest. */
  radius: { min: 0.72, max: 1 },
  /** The flame's rest, and how far the waves move it around that rest. */
  rest: 0.7,
  swing: 0.3,
  /** Three waves of unrelated lengths: a slow breath and a faint quiver (seconds, weight, phase). */
  waves: [
    { period: 2.6, weight: 0.5, phase: 0 },
    { period: 1.7, weight: 0.3, phase: 1.3 },
    { period: 0.43, weight: 0.2, phase: 2.1 },
  ],
}
const glowColor = (alpha: number) =>
  `rgba(${GLOW.color[0]}, ${GLOW.color[1]}, ${GLOW.color[2]}, ${alpha})`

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
  const flame = useSharedValue(GLOW.rest)
  const clock = useFrameCallback(({ timeSinceFirstFrame }) => {
    'worklet'
    const next = Math.floor(timeSinceFirstFrame / (1000 / LAMP_FPS)) % LAMP_FRAMES
    if (next !== frame.get()) frame.set(next)
    if (!burning) return
    const t = timeSinceFirstFrame / 1000
    let breath = 0
    for (const wave of GLOW.waves)
      breath += wave.weight * Math.sin((t * 2 * Math.PI) / wave.period + wave.phase)
    flame.set(GLOW.rest + GLOW.swing * breath)
  }, false)
  const running = focused && active && !reduced && !!sheet
  useEffect(() => {
    clock.setActive(running)
    if (reduced) {
      frame.set(0)
      flame.set(GLOW.rest)
    }
  }, [clock, running, reduced, frame, flame])

  const x = useDerivedValue(() => -frame.get() * size)
  const radius = size / 2

  const reach = Math.round(size * GLOW.reach)
  const glowSize = size + 2 * reach
  const center = glowSize / 2
  const outer = radius + reach
  const glowOpacity = useDerivedValue(
    () => GLOW.opacity.min + (GLOW.opacity.max - GLOW.opacity.min) * flame.get()
  )
  const glowRadius = useDerivedValue(
    () => radius + reach * (GLOW.radius.min + (GLOW.radius.max - GLOW.radius.min) * flame.get())
  )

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
                colors={[
                  glowColor(GLOW.alpha.rim),
                  glowColor(GLOW.alpha.rim),
                  glowColor(GLOW.alpha.middle),
                  glowColor(GLOW.alpha.edge),
                ]}
                positions={[0, radius / outer, (radius + reach * GLOW.middle) / outer, 1]}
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
