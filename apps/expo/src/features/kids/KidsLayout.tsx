import { useFonts } from 'expo-font'
import { Redirect } from 'expo-router'
import { Platform, useWindowDimensions, View } from 'react-native'
import { BlankStack } from 'react-native-screen-transitions/expo-router'
import { isKidsEnabled, kidsMedia } from './kidsConfig'
import { KidsSheetProvider } from './KidsSheet'
import { KIDS, KIDS_FONT_FILES } from './kidsTheme'
import { growOptions } from './kidsTransition'
import KidsWaiting from './KidsWaiting'

const fonts = Object.fromEntries(
  Object.entries(KIDS_FONT_FILES).map(([name, file]) => [name, { uri: kidsMedia(file) }])
)

const KidsPages = () => {
  const [ready, error] = useFonts(fonts)
  const { width, height } = useWindowDimensions()
  // Without its letters the section still reads, in the phone's own.
  if (!ready && !error) return <KidsWaiting failed={false} onRetry={() => {}} />
  return (
    <KidsSheetProvider>
      <View style={{ flex: 1, backgroundColor: KIDS.ink }}>
        {/* The page behind stays where it was left: a browser would lose its place if hidden. */}
        <BlankStack screenOptions={{ inactiveBehavior: Platform.OS === 'web' ? 'pause' : 'hide' }}>
          <BlankStack.Screen name="index" />
          <BlankStack.Screen
            name="series"
            options={{
              ...growOptions,
              gestureEnabled: true,
              gestureDirection: ['vertical', { gesture: 'horizontal', area: 'edge' }],
            }}
          />
          <BlankStack.Screen
            name="read"
            options={{
              ...growOptions,
              // Across the page a finger turns it: only the edge closes the story, and nothing
              // does over the open book.
              gestureEnabled: width <= height,
              gestureDirection: [{ gesture: 'horizontal', area: 'edge' }],
            }}
          />
        </BlankStack>
      </View>
    </KidsSheetProvider>
  )
}

const KidsLayout = () => (isKidsEnabled ? <KidsPages /> : <Redirect href="/" />)

export default KidsLayout
