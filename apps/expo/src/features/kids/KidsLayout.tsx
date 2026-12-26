import { useFonts } from 'expo-font'
import { Redirect, Stack } from 'expo-router'
import { isKidsEnabled, kidsMedia } from './kidsConfig'
import { KidsSheetProvider } from './KidsSheet'
import { KIDS, KIDS_FONT_FILES } from './kidsTheme'
import KidsWaiting from './KidsWaiting'

const fonts = Object.fromEntries(
  Object.entries(KIDS_FONT_FILES).map(([name, file]) => [name, { uri: kidsMedia(file) }])
)

const KidsPages = () => {
  const [ready, error] = useFonts(fonts)
  // Without its letters the section still reads, in the phone's own.
  if (!ready && !error) return <KidsWaiting failed={false} onRetry={() => {}} />
  return (
    <KidsSheetProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: KIDS.paper } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="story" />
        <Stack.Screen name="read" options={{ animation: 'fade' }} />
      </Stack>
    </KidsSheetProvider>
  )
}

const KidsLayout = () => (isKidsEnabled ? <KidsPages /> : <Redirect href="/" />)

export default KidsLayout
