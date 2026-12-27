import { Stack, useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import ReadingModeBar from './ReadingModeBar'

/** Below the status bar, which comes back with the buttons. */
const BAR_GAP = 8

/**
 * Reading mode's buttons on Android: the bar the web floats over its pages (ReadingModeBar), over
 * the reading screen's pages, under the status bar that comes back with it.
 */
export default function ReadingModeToolbar() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,
          // A swipe from the edge turns the page, not back out of reading mode.
          gestureEnabled: false,
        }}
      />
      <ReadingModeBar top={insets.top + BAR_GAP} onExit={() => router.back()} />
    </>
  )
}
