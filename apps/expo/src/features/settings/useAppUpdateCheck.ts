import * as Updates from 'expo-updates'
import { useAtom } from 'jotai/react'

import { appLogger } from '~helpers/agentObservability'
import { persistor } from '~redux/store'

import { type AppUpdateStatus, appUpdateStatusAtom } from './appUpdateStatus'

export type AppUpdateCheck = {
  check: () => Promise<void>
  isChecking: boolean
  /** The OTA update's progress, told by the row itself. The desktop updater has its own toasts. */
  status?: AppUpdateStatus
  restart?: () => void
}

/**
 * The settings row that looks for an OTA update on iOS and Android. It says where the update
 * stands (checking, downloading, ready) instead of toasts, and restarts the app once it is ready.
 */
export const useAppUpdateCheck = (): AppUpdateCheck | null => {
  const [status, setStatus] = useAtom(appUpdateStatusAtom)
  const isChecking = status === 'checking' || status === 'downloading'

  const check = async () => {
    if (isChecking || status === 'ready') return
    setStatus('checking')
    try {
      const result = await Updates.checkForUpdateAsync()
      // A rollback to the embedded JavaScript is not "available", yet it still has to be fetched.
      if (result.isAvailable || result.isRollBackToEmbedded) {
        setStatus('downloading')
        await Updates.fetchUpdateAsync()
        setStatus('ready')
      } else {
        setStatus('upToDate')
      }
    } catch (error) {
      appLogger.warn('startup', 'ota.manual_check_failed', { error })
      setStatus('error')
    }
  }

  const restart = () => {
    // State writes are throttled: the latest state is written before the reload.
    void persistor.flush().finally(() => Updates.reloadAsync())
  }

  return { check, isChecking, status, restart }
}
