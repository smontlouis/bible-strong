import { useEffect } from 'react'
import { AppState } from 'react-native'
import { trackAppOpened } from './analytics'

/** `app_opened` once a day, at start and when the app comes back to the front. */
export const useAppOpenedTracking = () => {
  useEffect(() => {
    void trackAppOpened()
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') void trackAppOpened()
    })
    return () => subscription.remove()
  }, [])
}
