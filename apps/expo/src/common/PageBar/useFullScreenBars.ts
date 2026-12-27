import { useEffect } from 'react'
import { Platform } from 'react-native'
import { SystemBars } from 'react-native-edge-to-edge'

import { hasStatusBarModule, setStatusBarHidden } from '../../../modules/bible-strong-status-bar'

/** Long enough for what comes with the bar to be on screen. */
const SETTLE = 60

/**
 * Takes the status bar away while a page shows alone, as reading mode does (WorkspaceLayout). On
 * iOS through the app's root view controller: an app built on UIScene ignores SystemBars. There the
 * change is animated, and a view laid out meanwhile would stretch into its place: the page goes
 * first.
 */
export const useFullScreenBars = (hidden: boolean) => {
  useEffect(() => {
    if (!hidden || Platform.OS === 'web') return
    // Binaries of runtime 28.3 have no status bar module: SystemBars there too.
    if (Platform.OS === 'ios' && hasStatusBarModule) {
      const hiding = setTimeout(() => setStatusBarHidden(true), SETTLE)
      return () => {
        clearTimeout(hiding)
        setTimeout(() => setStatusBarHidden(false), SETTLE)
      }
    }
    const bars = SystemBars.pushStackEntry({ hidden: { statusBar: true } })
    return () => SystemBars.popStackEntry(bars)
  }, [hidden])
}
