import { Platform } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'

/**
 * iOS and Android turn reading mode's pages under the finger, with a page curl drawn over captures
 * of the reader (BookPageCurl); on the web, and with reduced motion, the page changes without
 * animation.
 */
export const useBookPageCurl = () => {
  const reducesMotion = useReducedMotion()
  return Platform.OS !== 'web' && !reducesMotion
}
