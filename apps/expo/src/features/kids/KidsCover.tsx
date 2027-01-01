import { atom, useAtomValue, useSetAtom } from 'jotai'
import { useEffect } from 'react'
import { Platform } from 'react-native'
import { useAnimatedReaction } from 'react-native-reanimated'
import { useScreenAnimation } from 'react-native-screen-transitions'
import { scheduleOnRN } from 'react-native-worklets'

const coveredAtom = atom(false)

/**
 * Whether the children's stories hide the whole home, on Android: the pictures of a page left
 * drawn behind another still count in the graphics cache, and those of the home take a third of it.
 */
export const useHomeCovered = () => useAtomValue(coveredAtom)

const CoverTheHome = () => {
  const setCovered = useSetAtom(coveredAtom)
  const section = useScreenAnimation()
  useAnimatedReaction(
    () => {
      const { progress, closing, entering } = section.get().current
      return progress >= 1 && !closing && !entering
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
