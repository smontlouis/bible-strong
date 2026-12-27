import { useEffect, useState } from 'react'
import { useAnimatedReaction } from 'react-native-reanimated'
import { useScreenAnimation } from 'react-native-screen-transitions'
import { scheduleOnRN } from 'react-native-worklets'

/** The share of its opening after which a page is as good as there. */
const ARRIVED = 0.9
/** Past that it counts as there, whatever the transition says. */
const LIMIT = 800

/**
 * Whether the page has almost finished opening. What takes long to mount waits for it, so the page
 * leaves the moment it is tapped, and nothing is mounted while it grows.
 */
export const useArrived = () => {
  const [arrived, setArrived] = useState(false)
  const page = useScreenAnimation()
  useAnimatedReaction(
    () => page.get().current.progress >= ARRIVED,
    there => {
      if (there) scheduleOnRN(setArrived, true)
    }
  )
  useEffect(() => {
    const timer = setTimeout(() => setArrived(true), LIMIT)
    return () => clearTimeout(timer)
  }, [])
  return arrived
}
