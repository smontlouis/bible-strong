import { useRouter } from 'expo-router'
import { useEffect, useEffectEvent, useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { subscribeToHardwareBackPress } from '~helpers/hardwareBackPress'
import { toast } from '~helpers/toast'

/** How long the second press is waited for, and the message shown. */
export const EXIT_CONFIRMATION_MS = 2000

/**
 * Android: the back button leaves the app only when pressed twice. React Native asks the last
 * subscriber first: mounted before the rest of the app, this one is asked when no drawer, page or
 * sheet took the press. The router may have subscribed earlier, so what it can close is its own.
 */
export default function ExitConfirmation() {
  const router = useRouter()
  const { t } = useTranslation()
  const lastPressAt = useRef<number | undefined>(undefined)

  const onBackPress = useEffectEvent(() => {
    if (router.canGoBack()) return false
    const now = Date.now()
    if (lastPressAt.current !== undefined && now - lastPressAt.current < EXIT_CONFIRMATION_MS) {
      lastPressAt.current = undefined
      return false
    }
    lastPressAt.current = now
    toast(t('common.pressBackAgainToExit'), {
      id: 'exit-confirmation',
      duration: EXIT_CONFIRMATION_MS,
    })
    return true
  })

  useEffect(() => subscribeToHardwareBackPress(() => onBackPress()), [])

  return null
}
