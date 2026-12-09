import { useEffect, useState } from 'react'
import { Platform, StyleSheet } from 'react-native'
import { appleAuth, AppleButton } from '@invertase/react-native-apple-authentication'
import { useTranslation } from 'react-i18next'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Box, { HStack, TouchableBox } from '~common/ui/Box'
import Button from '~common/ui/Button'
import { FeatherIcon } from '~common/ui/Icon'
import * as Icon from '~common/ui/classNameIcons'
import ScrollView from '~common/ui/ScrollView'
import Text from '~common/ui/Text'
import { markAccountEntryOrigin } from '~helpers/accountEntryOrigin'
import { trackAnalyticsEvent } from '~helpers/analytics'
import FireAuth from '~helpers/FireAuth'
import useCurrentThemeSelector from '~helpers/useCurrentThemeSelector'
import ModalRouteFrame from '~navigation/ModalRouteFrame'
import StrobiAvatar from './StrobiAvatar'

type WayIn = 'apple' | 'google' | 'email' | 'register'

/**
 * Strobi for a visitor (2026-11-15): what it does, and the ways to sign in. Apple and Google sign
 * in from here in one tap (2026-12-09); e-mail goes through the sign-in page, which comes back
 * here. Nothing is read or sent before; once signed in, this page becomes the conversation.
 */
export default function AssistantGuestScreen() {
  const { t } = useTranslation()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { colorScheme } = useCurrentThemeSelector()
  const [signingIn, setSigningIn] = useState(false)
  useEffect(() => {
    void trackAnalyticsEvent('assistant_sign_in', { step: 'shown' })
  }, [])
  const begin = (method: WayIn) => {
    markAccountEntryOrigin('strobi')
    void trackAnalyticsEvent('assistant_sign_in', { step: 'started', method })
  }
  const signInWith = async (method: 'apple' | 'google') => {
    begin(method)
    setSigningIn(true)
    const stillLoading = await (method === 'apple' ? FireAuth.appleLogin() : FireAuth.googleLogin())
    setSigningIn(stillLoading)
  }
  return (
    <ModalRouteFrame>
      <Box className="bg-reverse flex-1">
        <HStack
          className="border-separator bg-reverse min-h-[50px] items-center pl-3 pr-2"
          style={{
            borderBottomWidth: StyleSheet.hairlineWidth,
            // iOS: room for the sheet's grabber. Android: a page under the status bar.
            paddingTop: Platform.OS === 'android' ? insets.top : 12,
            paddingBottom: 2,
          }}
        >
          {Platform.OS === 'android' && (
            <TouchableBox
              accessibilityRole="button"
              accessibilityLabel={t('assistant.modal.close')}
              onPress={() => router.back()}
              className="h-[44px] w-[40px] items-center justify-center"
            >
              <FeatherIcon name="arrow-left" size={20} />
            </TouchableBox>
          )}
          <Text accessibilityRole="header" className="flex-1 pl-1 text-[16px] font-bold">
            {t('strobi.settings.title')}
          </Text>
        </HStack>
        {/* In a sheet, iOS stretches a scroll view that is the screen's child over the header. */}
        <Box className="flex-1 overflow-hidden">
          <ScrollView
            backgroundColor="reverse"
            contentContainerStyle={{ padding: 24, paddingBottom: 24 + insets.bottom }}
          >
            <Box className="items-center pt-6">
              <StrobiAvatar animation="happy" size={112} settleAfterMs={4000} pettable />
            </Box>
            <Text className="mt-6 text-center text-[24px] font-bold">
              {t('assistant.guest.title')}
            </Text>
            <Text className="text-grey mt-3 text-center text-[15px] leading-[22px]">
              {t('assistant.guest.pitch')}
            </Text>
            <Box className="mt-8 gap-3">
              {Platform.OS === 'ios' && appleAuth.isSignUpButtonSupported && (
                <AppleButton
                  style={{ width: '100%', height: 48, opacity: signingIn ? 0.5 : 1 }}
                  cornerRadius={24}
                  buttonStyle={
                    colorScheme === 'dark' ? AppleButton.Style.WHITE : AppleButton.Style.BLACK
                  }
                  buttonType={AppleButton.Type.CONTINUE}
                  onPress={() => {
                    if (!signingIn) void signInWith('apple')
                  }}
                />
              )}
              <Button
                fullWidth
                disabled={signingIn}
                isLoading={signingIn}
                leftIcon={
                  <Box className="mr-[9px]">
                    <Icon.FontAwesome name="google" size={18} color="white" />
                  </Box>
                }
                onPress={() => void signInWith('google')}
              >
                {t('assistant.guest.google')}
              </Button>
              <Button
                fullWidth
                reverse
                disabled={signingIn}
                leftIcon={
                  <Box className="mr-[9px]">
                    <FeatherIcon name="mail" size={18} />
                  </Box>
                }
                onPress={() => {
                  begin('email')
                  router.push('/login')
                }}
              >
                {t('assistant.guest.email')}
              </Button>
              <TouchableBox
                accessibilityRole="button"
                disabled={signingIn}
                onPress={() => {
                  begin('register')
                  router.push('/register')
                }}
                className="min-h-[44px] items-center justify-center"
              >
                <Text className="text-grey text-[15px] underline">
                  {t('assistant.guest.register')}
                </Text>
              </TouchableBox>
            </Box>
          </ScrollView>
        </Box>
      </Box>
    </ModalRouteFrame>
  )
}
