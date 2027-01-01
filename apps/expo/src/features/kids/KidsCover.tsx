import { atom, useAtomValue, useSetAtom } from 'jotai'
import { useEffect, type ReactNode } from 'react'
import { Platform, View } from 'react-native'
import { useAnimatedReaction } from 'react-native-reanimated'
import { useScreenAnimation } from 'react-native-screen-transitions'
import { scheduleOnRN } from 'react-native-worklets'

const coveredAtom = atom(false)

/** Far enough to be out of any screen. */
const AWAY = 20000

/**
 * The home, out of the drawing while the children's stories hide the whole of it, on Android: the
 * pictures of a page left behind another still count in the graphics cache, and those of the home
 * take a third of it. It is moved out of a frame that detaches what it cannot show. Hidden with
 * `display: none` it lost its scroll.
 */
export const HomeUnderKids = ({ children }: { children: ReactNode }) => {
  const covered = useAtomValue(coveredAtom)
  return (
    <View
      collapsable={false}
      removeClippedSubviews={Platform.OS === 'android'}
      style={{ flex: 1, overflow: 'hidden' }}
    >
      <View collapsable={false} style={{ flex: 1, left: covered ? AWAY : 0 }}>
        {children}
      </View>
    </View>
  )
}

const CoverTheHome = () => {
  const setCovered = useSetAtom(coveredAtom)
  const section = useScreenAnimation()
  useAnimatedReaction(
    () => {
      const { progress, closing, entering, willAnimate } = section.get().current
      // `willAnimate` comes a frame before the page moves: the home is there for its first step.
      return progress >= 1 && !closing && !entering && !willAnimate
    },
    (covers, before) => {
      if (covers !== before) scheduleOnRN(setCovered, covers)
    }
  )
  // The home comes back whatever the way out.
  useEffect(() => () => setCovered(false), [setCovered])
  return null
}

/** Mounted in the section: the home is back as soon as a finger or a button starts to close it. */
const KidsCover = () => (Platform.OS === 'android' ? <CoverTheHome /> : null)

export default KidsCover
