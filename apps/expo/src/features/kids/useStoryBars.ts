import { useEffect } from 'react'
import { Platform } from 'react-native'
import { SystemBars } from 'react-native-edge-to-edge'

import { setStatusBarHidden } from '../../../modules/bible-strong-status-bar'

/**
 * Takes the status bar away while a story shows alone, as reading mode does (WorkspaceLayout). On
 * iOS through the app's root view controller: an app built on UIScene ignores SystemBars.
 */
export const useStoryBars = (hidden: boolean) => {
  useEffect(() => {
    if (!hidden || Platform.OS === 'web') return
    if (Platform.OS === 'ios') {
      setStatusBarHidden(true)
      return () => setStatusBarHidden(false)
    }
    const bars = SystemBars.pushStackEntry({ hidden: { statusBar: true } })
    return () => SystemBars.popStackEntry(bars)
  }, [hidden])
}
