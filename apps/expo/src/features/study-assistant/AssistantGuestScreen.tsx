import { useEffect } from 'react'
import { Platform } from 'react-native'
import { useIsFocused } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import SignInView, { type SignInChoice } from '~features/sign-in/SignInView'
import { markAccountEntryOrigin } from '~helpers/accountEntryOrigin'
import { trackAnalyticsEvent } from '~helpers/analytics'
import ModalRouteFrame from '~navigation/ModalRouteFrame'

const onChoice = (method: SignInChoice) => {
  markAccountEntryOrigin('strobi')
  void trackAnalyticsEvent('assistant_sign_in', { step: 'started', method })
}

/**
 * Strobi for a visitor (2026-11-15): the ways to sign in, on the page of the assistant itself.
 * Nothing is read or sent before; once signed in, this page becomes the conversation.
 */
export default function AssistantGuestScreen() {
  const insets = useSafeAreaInsets()
  const isFocused = useIsFocused()
  useEffect(() => {
    void trackAnalyticsEvent('assistant_sign_in', { step: 'shown' })
  }, [])
  return (
    <ModalRouteFrame>
      <SignInView
        origin="strobi"
        // iOS: room for the sheet's grabber. Android: a page under the status bar.
        topRoom={Platform.OS === 'android' ? insets.top : 12}
        // The sheet and the panel close by themselves; Android's page needs its own way back.
        hasBackButton={Platform.OS === 'android'}
        takesHardwareBack={isFocused}
        onChoice={onChoice}
      />
    </ModalRouteFrame>
  )
}
