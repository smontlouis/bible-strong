import { useFonts } from 'expo-font'
import { Redirect, useNavigation, usePathname } from 'expo-router'
import { useEffect } from 'react'
import { Platform, useWindowDimensions, View } from 'react-native'
import { BlankStack } from 'react-native-screen-transitions/expo-router'
import { isKidsEnabled, KIDS_PATH, kidsMedia } from './kidsConfig'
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
  const navigation = useNavigation()
  const home = usePathname() === KIDS_PATH
  // For iOS the whole section is one page: its own back swipe would close it all at once from a
  // series or a story, which close themselves.
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: home })
  }, [navigation, home])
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
              gestureEnabled: true,
              // Pulled down the story closes, as a series does. Across the page a finger turns
              // it: only the edge closes it that way, and not over the open book.
              gestureDirection:
                width > height ? 'vertical' : ['vertical', { gesture: 'horizontal', area: 'edge' }],
            }}
          />
        </BlankStack>
      </View>
    </KidsSheetProvider>
  )
}

const KidsLayout = () => (isKidsEnabled ? <KidsPages /> : <Redirect href="/" />)

export default KidsLayout
