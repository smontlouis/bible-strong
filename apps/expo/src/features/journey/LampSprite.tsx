import { Canvas, Circle, Group, Image, rect, rrect, useImage } from '@shopify/react-native-skia'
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
 * The painted lamp of « Série » in a round with a thin rim. The UI thread steps through the
 * state's sheet at ten frames a second; only a new frame redraws the canvas. It holds the first
 * frame when motion is reduced, and stops while the screen is covered or the app is away.
 */
const LampSprite = ({ status, size, rim }: { status: LampStatus; size: number; rim: string }) => {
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
  const clock = useFrameCallback(({ timeSinceFirstFrame }) => {
    'worklet'
    const next = Math.floor(timeSinceFirstFrame / (1000 / LAMP_FPS)) % LAMP_FRAMES
    if (next !== frame.get()) frame.set(next)
  }, false)
  const running = focused && active && !reduced && !!sheet
  useEffect(() => {
    clock.setActive(running)
    if (reduced) frame.set(0)
  }, [clock, running, reduced, frame])

  const x = useDerivedValue(() => -frame.get() * size)
  const radius = size / 2

  return (
    <View style={{ width: size, height: size }}>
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
