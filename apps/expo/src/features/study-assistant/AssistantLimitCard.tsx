import { useAtomValue } from 'jotai'
import { use, useEffect, useState } from 'react'
import { trackAnalyticsEvent } from '~helpers/analytics'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'

import Box from '~common/ui/Box'
import Button from '~common/ui/Button'
import Text from '~common/ui/Text'
import { premiumStatusAtom } from '~features/premium/premiumStatus'
import { usePremiumVisible } from '~features/premium/premiumVisibility'
import useLanguage from '~helpers/useLanguage'

import { ComposerInsetContext, useAssistantSheet } from './assistantSheetContext'
import { quotaReturn, resumeDate } from './assistantQuota'
import { useAssistantQuota } from './useAssistantQuota'
import StrobiAvatar from './StrobiAvatar'
import { useStrobiReaction } from './useStrobiReaction'

/**
 * The daily quota is used up: Strobi grows drowsy and falls asleep until the questions come
 * back, at the hour said in the reader's own time. Where Premium is sold, it is offered here,
 * the one place where its value is plain.
 *
 * Docked, it takes the composer's place at the bottom of the page: nothing can be asked then.
 */
export default function AssistantLimitCard({
  paused = false,
  docked = false,
}: {
  paused?: boolean
  docked?: boolean
}) {
  const { t } = useTranslation()
  const lang = useLanguage()
  const { navigate } = useAssistantSheet()
  const premium = useAtomValue(premiumStatusAtom)
  const premiumVisible = usePremiumVisible()
  // The sentence names the account's daily questions once the service has said how many.
  const quota = useAssistantQuota()
  const [now] = useState(() => new Date())
  const { key, time, count } = quotaReturn(
    now,
    lang,
    quota?.kind === 'daily' ? quota.limit : undefined
  )
  const [animation] = useStrobiReaction('sleeping', { animation: 'drowsy', ms: 2800 })
  const offersPremium = premium.kind === 'none' && premiumVisible
  // The step of the funnel to Premium: the questions spent, shown to the reader.
  useEffect(() => {
    void trackAnalyticsEvent('assistant_limit_reached', {
      kind: paused ? 'paused' : (quota?.kind ?? 'daily'),
      offers_premium: offersPremium,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const insets = useSafeAreaInsets()
  const inset = use(ComposerInsetContext)
  const card = (
    <Box
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      className={`bg-light-grey items-center px-5 pb-5 pt-3 ${docked ? 'rounded-[16px]' : 'my-3 rounded-[12px]'}`}
    >
      <StrobiAvatar animation={animation} size={docked ? 64 : 96} settleAfterMs={5000} pettable />
      <Text className="mt-1 text-center text-[16px] font-semibold">
        {t('assistant.limitCard.title')}
      </Text>
      <Text className="text-grey mt-1 text-center text-[14px] leading-[20px]">
        {
          // The free questions are paused until the first of next month, not just until tomorrow.
          paused
            ? quota?.kind === 'paused'
              ? t('assistant.limitCard.paused', { date: resumeDate(quota.resumesAt, lang) })
              : t('assistant.freePausedUndated')
            : t(key, { time, count })
        }
      </Text>
      {offersPremium ? (
        <>
          <Text className="text-grey mt-3 text-center text-[14px] leading-[20px]">
            {t('assistant.limitCard.premiumHint')}
          </Text>
          <Box className="mt-3 self-stretch">
            <Button
              fullWidth
              onPress={() =>
                navigate({
                  pathname: '/premium',
                  params: { from: 'assistant', door: 'assistant_limit' },
                })
              }
            >
              {t('assistant.limitCard.premium')}
            </Button>
          </Box>
        </>
      ) : null}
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
