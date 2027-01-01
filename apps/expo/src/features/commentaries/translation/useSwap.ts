import { useEffect, useState } from 'react'
import { cubicBezier } from 'react-native-reanimated'

const OUT = 110
const IN = 200
export const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1)

/** What takes the place of something else: the first fades away, then the second comes. */
export const useSwap = <T>(value: T) => {
  const [shown, setShown] = useState(value)
  const leaving = shown !== value
  useEffect(() => {
    if (!leaving) return
    const timer = setTimeout(() => setShown(() => value), OUT)
    return () => clearTimeout(timer)
  }, [leaving, value])
  return {
    shown,
    style: {
      opacity: leaving ? 0 : 1,
      transitionProperty: 'opacity' as const,
      transitionDuration: leaving ? OUT : IN,
      transitionTimingFunction: EASE_OUT,
    },
  }
}
