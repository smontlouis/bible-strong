import { useIsFocused } from 'expo-router'
import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated'

/**
 * Seconds of play: it holds still out of sight (`shown`, or behind another page), away from the app
 * and in reduced motion.
 */
export function useKidsClock(shown = true) {
  const clock = useSharedValue(0)
  const reduced = useReducedMotion()
  const focused = useIsFocused()
  const [active, setActive] = useState(AppState.currentState !== 'background')
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state =>
      setActive(state !== 'background')
    )
    return () => subscription.remove()
  }, [])
  const frames = useFrameCallback(({ timeSincePreviousFrame }) => {
    'worklet'
    // A long pause does not make everything jump.
    clock.set(clock.get() + Math.min(timeSincePreviousFrame ?? 0, 100) / 1000)
  }, false)
  const running = shown && focused && active && !reduced
  useEffect(() => {
    frames.setActive(running)
  }, [frames, running])
  return clock
}
