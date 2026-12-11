import type { HrefObject } from 'expo-router'
import { Linking } from 'react-native'
import { getBibleViewRouteForStrongOsisReference } from '~features/lexique/strongReferenceNavigation'
import { passageOsisFromLink } from '~features/study-assistant/linkifyBibleReferences'
import { safeLink } from '~features/study-assistant/markdown'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'

/**
 * Opens what an entry points to: a Bible reference of its text, an app path (`/plans`) or a
 * web address.
 */
export function useOpenNewsLink() {
  const push = usePushRouteOnce()
  return (url: string) => {
    const osis = passageOsisFromLink(url)
    if (osis) {
      const route = getBibleViewRouteForStrongOsisReference(osis)
      if (route) push(route)
      return
    }
    if (url.startsWith('/')) {
      push({ pathname: url as HrefObject['pathname'] })
      return
    }
    const safe = safeLink(url)
    if (safe) void Linking.openURL(safe).catch(() => {})
  }
}
