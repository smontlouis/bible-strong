import { useNavigation } from 'expo-router'
import { useEffect, useState } from 'react'

/** What this hook uses of a screen in a native stack: the end of its transitions, its parent. */
type StackNavigation = {
  addListener: (
    type: 'transitionEnd',
    callback: (event: { data: { closing: boolean } }) => void
  ) => () => void
  getParent: () => StackNavigation | undefined
}

/**
 * A key for a Skia `<Canvas>` that changes each time its screen has finished arriving, pushed or
 * uncovered: keyed with it, the canvas is mounted afresh then and draws its picture again.
 *
 * With @shopify/react-native-skia 2.14.0 a canvas of a page being pushed sometimes stays blank
 * (seen on « Chapitres lus », its summary bar or its grid, about one first opening in a few). The
 * native view is there, at its size, with nothing to draw. Probable cause, read in Skia's iOS code
 * and not proven: when the transition takes the view out of its parent and puts it back, Skia
 * makes it a new drawing surface, while the picture it had received was already handed over and
 * is not sent again. A new canvas mounted once the screen has settled gets its picture anew.
 *
 * The screen's arrival is the end of its transition in its own stack or in any stack above it
 * (the journey opens inside its own stack, itself pushed on the app's).
 */
export const useSkiaRedrawKey = () => {
  const navigation = useNavigation()
  const [key, setKey] = useState(0)

  useEffect(() => {
    const unsubscribes: (() => void)[] = []
    let current = navigation as unknown as StackNavigation | undefined
    while (current) {
      unsubscribes.push(
        current.addListener('transitionEnd', event => {
          // A screen leaving needs no new drawing.
          if (!event.data.closing) setKey(value => value + 1)
        })
      )
      current = current.getParent()
    }
    return () => unsubscribes.forEach(unsubscribe => unsubscribe())
  }, [navigation])

  return key
}
