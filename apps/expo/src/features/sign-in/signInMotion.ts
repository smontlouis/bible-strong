import { cubicBezier, useReducedMotion } from 'react-native-reanimated'

/** The page's one curve: it leaves at once and settles slowly. */
export const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1)

/** Motions of the sign-in page, at rest when the system asks for less motion. */
export const useSignInMotion = () => {
  const reduced = useReducedMotion()
  return {
    reduced,
    /** A change of state that plays, on a Reanimated view. */
    move: (property: string | string[], duration: number, delay = 0) =>
      ({
        transitionProperty: property,
        transitionDuration: reduced ? 0 : duration,
        transitionDelay: reduced ? 0 : delay,
        transitionTimingFunction: EASE_OUT,
      }) as const,
  }
}
