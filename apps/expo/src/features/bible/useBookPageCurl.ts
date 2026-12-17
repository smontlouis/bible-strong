import { Platform } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'

/**
 * iOS turns reading mode's pages under the finger, with a page curl drawn over captures of the
 * reader (BookPageCurl); elsewhere, and with reduced motion, the page turns its own leaf.
 */
export const useBookPageCurl = () => {
  const reducesMotion = useReducedMotion()
  return Platform.OS === 'ios' && !reducesMotion
}
