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
 * The glow of a burning lamp, every setting in one place: a soft gradient of one colour, from the
 * round's rim out to nothing, whose intensity and size follow the flame. `flame` goes from 0 to 1
 * and back as the waves add up.
 */
const GLOW = {
  /** How far the glow reaches past the round at its full size, as a share of the round's size. */
  reach: 0.3,
  /** A warm amber, the light of a flame, the same by day and by night (red, green, blue). */
  color: [255, 168, 64] as const,
  /** The colour's opacity at the round's rim, at the weakest and the strongest of the flame. */
  intensity: { min: 0.25, max: 0.35 },
  /** The glow's size, at the weakest and the strongest of the flame: 1 is its full reach, never more. */
  scale: { min: 0.85, max: 1 },
  /** While a missed day waits to be caught up, the intensity is multiplied by this: a weaker light. */
  catchUp: 0.5,
  /** Three waves of unrelated lengths: a slow breath and a faint quiver (seconds, weight, phase). */
  waves: [
    { period: 2.6, weight: 0.5, phase: 0 },
    { period: 1.7, weight: 0.3, phase: 1.3 },
    { period: 0.43, weight: 0.2, phase: 2.1 },
  ],
}
/** How the colour fades from the rim (0) to the glow's edge (1): soft, never a line. */
const FADE = [
  { at: 0, alpha: 1 },
  { at: 0.3, alpha: 0.5 },
  { at: 0.65, alpha: 0.15 },
  { at: 1, alpha: 0 },
]
const glowColor = (alpha: number) =>
  `rgba(${GLOW.color[0]}, ${GLOW.color[1]}, ${GLOW.color[2]}, ${alpha})`

/**
 * The painted lamp of « Série » in a round with a thin rim. The UI thread steps through the
 * state's sheet at ten frames a second; only a new frame redraws the canvas. It holds the first
 * frame when motion is reduced, and stops while the screen is covered or the app is away.
 * With `glow`, a burning lamp casts a warm light around its round that breathes and flickers
 * like a flame, slow and uneven; it holds still when motion is reduced. `dim` weakens it while a
 * missed day waits to be caught up.
 */
const LampSprite = ({
  status,
  size,
  rim,
  glow = false,
  dim = false,
}: {
  status: LampStatus
  size: number
  rim: string
  glow?: boolean
  dim?: boolean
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
  const flame = useSharedValue(0.5)
  const clock = useFrameCallback(({ timeSinceFirstFrame }) => {
    'worklet'
    const next = Math.floor(timeSinceFirstFrame / (1000 / LAMP_FPS)) % LAMP_FRAMES
    if (next !== frame.get()) frame.set(next)
    if (!burning) return
    const t = timeSinceFirstFrame / 1000
    let breath = 0
    let weights = 0
    for (const wave of GLOW.waves) {
      breath += wave.weight * Math.sin((t * 2 * Math.PI) / wave.period + wave.phase)
      weights += wave.weight
    }
    flame.set((breath / weights + 1) / 2)
  }, false)
  const running = focused && active && !reduced && !!sheet
  useEffect(() => {
    clock.setActive(running)
    if (reduced) {
      frame.set(0)
      flame.set(0.5)
    }
  }, [clock, running, reduced, frame, flame])

  const x = useDerivedValue(() => -frame.get() * size)
  const radius = size / 2

  const reach = Math.round(size * GLOW.reach)
  const glowSize = size + 2 * reach
  const center = glowSize / 2
  const outer = radius + reach
  const strength = dim ? GLOW.catchUp : 1
  const glowOpacity = useDerivedValue(
    () => strength * (GLOW.intensity.min + (GLOW.intensity.max - GLOW.intensity.min) * flame.get())
  )
  const glowScale = useDerivedValue(() => [
    { scale: GLOW.scale.min + (GLOW.scale.max - GLOW.scale.min) * flame.get() },
  ])
  // The colour fills the round and fades past its rim; the round hides what lies under it.
  const rimStop = radius / outer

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
          <Group opacity={glowOpacity} origin={vec(center, center)} transform={glowScale}>
            <Circle cx={center} cy={center} r={outer}>
              <RadialGradient
                c={vec(center, center)}
                r={outer}
                colors={[glowColor(1), ...FADE.map(stop => glowColor(stop.alpha))]}
                positions={[0, ...FADE.map(stop => rimStop + (1 - rimStop) * stop.at)]}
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
