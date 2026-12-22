import { use } from 'react'
import { useTranslation } from 'react-i18next'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import Box from '~common/ui/Box'
import Button from '~common/ui/Button'
import Text from '~common/ui/Text'

import { ComposerInsetContext } from './assistantSheetContext'
import { useEmailVerificationWatch } from './useAssistantQuota'
import { useVerificationEmail } from './useVerificationEmail'

/**
 * The free questions wait for a verified address. The card resends the link, and the questions
 * open by themselves once the reader has followed it. It names the address, where a typing mistake
 * shows, and the spam folder, where the mail often waits.
 *
 * Docked, it takes the composer's place at the bottom of the page: nothing can be asked then.
 */
export default function AssistantVerifyEmailCard({
  limit,
  docked = false,
}: {
  limit: number | null
  docked?: boolean
}) {
  const { t } = useTranslation()
  const { address, state, resend } = useVerificationEmail()
  const insets = useSafeAreaInsets()
  const inset = use(ComposerInsetContext)
  useEmailVerificationWatch(true)
  const card = (
    <Box
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      className={`bg-light-grey px-5 pb-5 pt-4 ${docked ? 'rounded-[16px]' : 'my-3 rounded-[12px]'}`}
    >
      <Text className="text-[16px] font-semibold">{t('assistant.verifyCard.title')}</Text>
      <Text className="text-grey mt-1 text-[14px] leading-[20px]">
        {limit ? t('assistant.verifyCard.detail', { count: limit }) : t('assistant.verifyEmail')}
      </Text>
      {!!address && (
        <Text className="text-grey mt-2 text-[14px] leading-[20px]">
          {t('assistant.verifyCard.sentTo')}{' '}
          <Text className="text-[14px] font-semibold leading-[20px]">{address}</Text>
        </Text>
      )}
      <Text className="text-grey mt-2 text-[14px] leading-[20px]">
        {t('assistant.verifyCard.spam')}
      </Text>
      <Box className="mt-4 self-start">
        <Button
          small
          isLoading={state === 'sending'}
          disabled={state !== 'idle'}
          onPress={() => void resend()}
        >
          {t(state === 'sent' ? 'assistant.verifyCard.sent' : 'assistant.verifyCard.resend')}
        </Button>
      </Box>
    </Box>
  )
  if (!docked) return card
  return (
    <Box
      className="bg-reverse px-3 pt-1"
      onLayout={event => inset.setHeight(Math.ceil(event.nativeEvent.layout.height))}
      style={{ paddingBottom: insets.bottom + 4 }}
    >
      {card}
    </Box>
  )
}
