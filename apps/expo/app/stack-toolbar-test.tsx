import { Redirect, Stack, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, ScrollView, Text } from 'react-native'
import useCurrentThemeSelector from '~helpers/useCurrentThemeSelector'

// TEMPORARY (development only): how Expo Router's native toolbar places reading mode's buttons
// on an iPad and an iPhone Duo, header and status bar shown or hidden at a tap.
const PARAGRAPH =
  "Au commencement, Dieu créa les cieux et la terre. La terre était informe et vide : il y avait des ténèbres à la surface de l'abîme, et l'esprit de Dieu se mouvait au-dessus des eaux. Dieu dit : Que la lumière soit ! Et la lumière fut. Dieu vit que la lumière était bonne ; et Dieu sépara la lumière d'avec les ténèbres."

export default function StackToolbarTest() {
  const router = useRouter()
  const [shown, setShown] = useState(true)
  const [zen, setZen] = useState(false)
  const { colorScheme } = useCurrentThemeSelector()
  // A tap on the page does not reach it under the toolbar: the eye hides it all for 4 s.
  useEffect(() => {
    if (shown) return
    const timer = setTimeout(() => setShown(true), 4000)
    return () => clearTimeout(timer)
  }, [shown])
  if (!__DEV__) return <Redirect href="/" />
  const color = colorScheme === 'dark' ? '#eee' : '#111'
  return (
    <>
      <Stack.Screen
        options={{
          headerShown: shown,
          headerTransparent: true,
          title: shown ? 'Genèse 1' : '',
          statusBarHidden: !shown,
        }}
      />
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button hidden={!shown} icon="xmark" onPress={() => router.back()} />
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          hidden={!shown}
          icon={zen ? 'eye.slash.fill' : 'eye.slash'}
          onPress={() => {
            setZen(!zen)
            setShown(false)
          }}
        />
        <Stack.Toolbar.Button hidden={!shown} icon="textformat.size" onPress={() => {}} />
      </Stack.Toolbar>
      <Stack.Toolbar>
        <Stack.Toolbar.Button hidden={!shown} icon="chevron.left" onPress={() => {}} />
        <Stack.Toolbar.Spacer />
        <Stack.Toolbar.Button hidden={!shown} icon="ellipsis" onPress={() => {}} />
      </Stack.Toolbar>
      <ScrollView contentInsetAdjustmentBehavior="never">
        <Pressable onPress={() => setShown(!shown)} style={{ padding: 32, paddingTop: 24 }}>
          {Array.from({ length: 12 }, (_, i) => (
            <Text key={i} style={{ color, fontSize: 19, lineHeight: 30, marginBottom: 12 }}>
              {PARAGRAPH}
            </Text>
          ))}
        </Pressable>
      </ScrollView>
    </>
  )
}
