import type { ReactNode } from 'react'
import { Platform, StyleSheet } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { FullWindowOverlay } from 'react-native-screens'

/**
 * On iOS a form sheet is a UIKit presentation laid over the whole React Native root: what must stay
 * in front of it, as Strobi's bubble does, takes a layer of the window of its own, with its own
 * root for gestures. Elsewhere the root's last child is already in front.
 */
export function AboveEverything({ children }: { children: ReactNode }) {
  if (Platform.OS !== 'ios') return children
  return (
    <FullWindowOverlay>
      <GestureHandlerRootView style={StyleSheet.absoluteFill} pointerEvents="box-none">
        {children}
      </GestureHandlerRootView>
    </FullWindowOverlay>
  )
}
