import { useQueryClient } from '@tanstack/react-query'
import { useFonts } from 'expo-font'
import { useNavigation, usePathname } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Platform, useWindowDimensions, View } from 'react-native'
import { BlankStack } from 'react-native-screen-transitions/expo-router'
import { useConnectionStatus } from '~helpers/useConnection'

import { KIDS_PATH } from './kidsConfig'
import { networkReturned } from './kidsFiles'
import { useFormerKidsProgress } from './kidsProgress'
import { KidsSheetProvider } from './KidsSheet'
import { KIDS, KIDS_FONT_FILES } from './kidsTheme'
import { growOptions, pullToClose } from './kidsTransition'
import KidsCover from './KidsCover'
import KidsWaiting from './KidsWaiting'
import { readAgain, readVoicesAgain } from './useKidsCatalog'

const KidsLayout = () => {
  const [ready, error] = useFonts(KIDS_FONT_FILES)
  const { width, height } = useWindowDimensions()
  const navigation = useNavigation()
  const home = usePathname() === KIDS_PATH
  // For the app the whole section is one page: its own gesture would close it all at once from a
  // series or a story, which close themselves, and under a sheet, which a finger pulls down too.
  const [covered, setCovered] = useState(false)
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: home && !covered })
  }, [navigation, home, covered])
  useFormerKidsProgress()
  // The pictures that could not come are asked again, and the downloads go on.
  const connection = useConnectionStatus()
  const wasOffline = useRef(false)
  const client = useQueryClient()
  useEffect(() => {
    if (connection === 'offline') wasOffline.current = true
    else if (connection === 'internet' && wasOffline.current) {
      wasOffline.current = false
      networkReturned()
      void readAgain(client)
    }
  }, [connection, client])
  // The media host can fail while the network holds.
  useEffect(() => {
    const timer = setInterval(() => void readVoicesAgain(client), 20_000)
    return () => clearInterval(timer)
  }, [client])
  // Without its letters the section still reads, in the phone's own.
  if (!ready && !error) return <KidsWaiting failed={false} onRetry={() => {}} />
  return (
    <KidsSheetProvider onCover={setCovered}>
      <KidsCover />
      <View style={{ flex: 1, backgroundColor: KIDS.ink }}>
        {/* The page behind stays where it was left: a browser would lose its place if hidden. */}
        <BlankStack screenOptions={{ inactiveBehavior: Platform.OS === 'web' ? 'pause' : 'hide' }}>
          <BlankStack.Screen name="index" />
          <BlankStack.Screen
            name="series"
            options={{
              ...growOptions,
              gestureEnabled: true,
              gestureDirection: pullToClose,
            }}
          />
          <BlankStack.Screen
            name="read"
            options={{
              ...growOptions,
              gestureEnabled: true,
              // Pulled down the story closes, as a series does. Across the page a finger turns
              // it: only the edge closes it that way, and not over the open book.
              gestureDirection: width > height ? 'vertical' : pullToClose,
            }}
          />
        </BlankStack>
      </View>
    </KidsSheetProvider>
  )
}

export default KidsLayout
