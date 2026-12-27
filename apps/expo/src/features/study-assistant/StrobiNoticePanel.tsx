import { useTranslation } from 'react-i18next'
import Box, { TouchableBox } from '~common/ui/Box'
import Button from '~common/ui/Button'
import Text from '~common/ui/Text'
import StrobiAvatar from './StrobiAvatar'
import type { StrobiNoticeKind } from './strobiNotice'

/**
 * What a text of Strobi costs and who pays for it, told once before the first one a reader opens
 * without Premium. The text stays one tap away: the invitation to Premium comes second, except
 * for a text that only Premium has written.
 */
export default function StrobiNoticePanel({
  kind,
  onRead,
  onPremium,
  onAsk,
}: {
  kind: StrobiNoticeKind
  onRead: () => void
  onPremium: () => void
  onAsk: () => void
}) {
  const { t } = useTranslation()
  const missing = kind === 'missing'
  return (
    <Box className="items-center px-1 pt-5">
      <Box className="h-[116px] w-[116px] items-center justify-center rounded-full bg-light-primary">
        <StrobiAvatar
          animation="idle"
          size={84}
          face={missing ? 'inspecting' : 'happy'}
          settleAfterMs={4000}
        />
      </Box>
      <Text accessibilityRole="header" className="mt-4 text-center text-[20px] font-bold">
        {t(`strobiNotice.${kind}.title`)}
      </Text>
      <Text className="text-grey mt-2 text-center text-[15px] leading-[22px]">
        {t(`strobiNotice.${kind}.text`)}
      </Text>
      <Box className="mt-5 self-stretch">
        <Button fullWidth onPress={missing ? onPremium : onRead}>
          {missing ? t('assistant.limitCard.premium') : t(`strobiNotice.${kind}.read`)}
        </Button>
      </Box>
      <TouchableBox
        accessibilityRole="button"
        onPress={missing ? onAsk : onPremium}
        className="mt-1 min-h-[44px] justify-center px-3"
      >
        <Text className="text-link text-[15px] font-semibold">
          {missing ? t('verseSheet.askInstead') : t('strobiNotice.support')}
        </Text>
      </TouchableBox>
    </Box>
  )
}
