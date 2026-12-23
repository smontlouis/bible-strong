import { Platform } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'

/**
 * iOS turns reading mode's pages under the finger, with a page curl drawn over captures of the
 * reader (BookPageCurl); on the web, and with reduced motion, the page changes without animation.
 * Android too on this branch: binaries of runtime 28.3 lack the Skia patch that captures a WebView,
 * and the curl would turn blank pages.
 */
export const useBookPageCurl = () => {
  const reducesMotion = useReducedMotion()
  return Platform.OS === 'ios' && !reducesMotion
}
