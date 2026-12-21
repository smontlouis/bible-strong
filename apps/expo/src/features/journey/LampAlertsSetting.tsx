import { useAtom } from 'jotai/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import Link from '~common/Link'
import { HStack, VStack } from '~common/ui/Box'
import Card from '~common/ui/Card'
import { FeatherIcon } from '~common/ui/Icon'
import Switch from '~common/ui/Switch'
import Text from '~common/ui/Text'
import { useReadingReminderPermission } from '~features/daily-reading/useReadingReminderPermission'
import { IS_BROWSER } from '~desktop/isDesktop'

import { lampAlertsAtom } from './lampAlertsAtom'

/**
 * « Alertes de la série », on the Série page: the lamp's notifications on this device (the evening
 * it waits, the last evening to catch up a day, a reserve used). On unless the reader stops them;
 * turning them on asks for notifications if the device never allowed them. The browser has none.
 */
export default function LampAlertsSetting() {
  const { t } = useTranslation()
  const [enabled, setEnabled] = useAtom(lampAlertsAtom)
  const [pending, setPending] = useState(false)
  const delivery = useReadingReminderPermission()
  if (IS_BROWSER) return null

  const on = enabled && delivery.permission === 'allowed'
  const toggle = async (value: boolean) => {
    if (!value) {
      setEnabled(false)
      return
    }
    setPending(true)
    const allowed = delivery.permission === 'allowed' || (await delivery.request())
    setPending(false)
    if (allowed) setEnabled(true)
  }

  return (
    <Card className="p-[16px] gap-[8px]">
      <HStack className="items-center justify-between gap-[16px]">
        <HStack className="flex-1 items-center gap-[8px]">
          <FeatherIcon name="bell" size={18} color="primary" />
          <Text className="flex-1 font-bold text-default">{t('journey.lamp.setting.title')}</Text>
        </HStack>
        <Switch
          disabled={pending}
          value={on}
          accessibilityLabel={t('journey.lamp.setting.title')}
          onValueChange={value => void toggle(value)}
        />
      </HStack>
      <VStack className="gap-[8px]">
        <Text className="text-[13px] leading-[20px] text-grey">
          {t('journey.lamp.setting.detail')}
        </Text>
        {delivery.permission === 'denied' && (
          <Link
            onPress={() => void delivery.openSettings()}
            className="min-h-[44px] justify-center"
          >
            <Text className="font-bold text-link">{t('dailyReading.notificationSettings')}</Text>
          </Link>
        )}
      </VStack>
    </Card>
  )
}
