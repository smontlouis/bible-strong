import { useAtom } from 'jotai/react'

import { useReadingReminderPermission } from '~features/daily-reading/useReadingReminderPermission'
import { IS_BROWSER } from '~desktop/isDesktop'

import { lampAlertsAtom } from './lampAlertsAtom'

/**
 * « Alertes de la série », in the menu of « Mon parcours »: the lamp's notifications on this device
 * (the evening it waits, the last evening to catch up a day, a reserve used). On unless the reader
 * stops them; turning them on asks for notifications when the device never allowed them, and opens
 * the system's settings when it refused them. The browser has none.
 */
export const useLampAlerts = () => {
  const [enabled, setEnabled] = useAtom(lampAlertsAtom)
  const delivery = useReadingReminderPermission()
  return {
    available: !IS_BROWSER,
    on: enabled && delivery.permission === 'allowed',
    toggle: async () => {
      if (enabled && delivery.permission === 'allowed') {
        setEnabled(false)
        return
      }
      if (delivery.permission === 'denied') {
        setEnabled(true)
        await delivery.openSettings()
        return
      }
      const allowed = delivery.permission === 'allowed' || (await delivery.request())
      if (allowed) setEnabled(true)
    },
  }
}
