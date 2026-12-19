import * as Updates from 'expo-updates'
import { getDefaultStore } from 'jotai/vanilla'
import { useEffect } from 'react'
import { AppState } from 'react-native'

import { type AppUpdateStatus, appUpdateStatusAtom } from '~features/settings/appUpdateStatus'
import { appLogger } from './agentObservability'
import { areAutomaticUpdatesEnabled } from './runtimeConfig'

type UpdateClient = Pick<typeof Updates, 'checkForUpdateAsync' | 'fetchUpdateAsync'>

type AutomaticUpdateOptions = {
  updates: UpdateClient
  onDownloading: () => void
  onReady: () => void
}

export const checkAndApplyAutomaticUpdate = async ({
  updates,
  onDownloading,
  onReady,
}: AutomaticUpdateOptions): Promise<boolean> => {
  const update = await updates.checkForUpdateAsync()

  // A rollback to the embedded JavaScript is not "available", yet it still has to be fetched.
  if (!update.isAvailable && !update.isRollBackToEmbedded) return false

  onDownloading()
  await updates.fetchUpdateAsync()
  onReady()

  return true
}

/**
 * What kind of failure an update's check or download met, as `diagnostic.error_code`. The native
 * message names the asset's address, which changes with every update: without a code, Sentry
 * opened new issues for the same failure each day (#579).
 */
export const updateErrorCode = (error: unknown): string | undefined => {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  if (/timeout|timed out/i.test(message)) return 'OTA_DOWNLOAD_TIMEOUT'
  if (
    /unable to resolve host|failed to connect|network is unreachable|connection (reset|abort|refused)|software caused connection abort|offline/i.test(
      message
    )
  ) {
    return 'OTA_NETWORK_UNAVAILABLE'
  }
  if (/failed to download asset|failed to load all assets/i.test(message)) {
    return 'OTA_ASSET_DOWNLOAD_FAILED'
  }
  return undefined
}

type AutomaticUpdaterOptions = AutomaticUpdateOptions & {
  /** Every failure, so that what the download showed can be put back. */
  onFailed?: () => void
  onError: (error: unknown) => void
  onRetry?: () => void
}

/**
 * One automatic update per launch. A check or a download that fails, typically cut short when
 * the app leaves the foreground, leaves the next attempt free to run; only the first failure is
 * reported.
 */
export const createAutomaticUpdater = () => {
  let state: 'idle' | 'running' | 'done' = 'idle'
  let reported = false

  return async ({ onFailed, onError, onRetry, ...options }: AutomaticUpdaterOptions) => {
    if (state !== 'idle') return
    if (reported) onRetry?.()
    state = 'running'
    try {
      await checkAndApplyAutomaticUpdate(options)
      state = 'done'
    } catch (error) {
      state = 'idle'
      onFailed?.()
      if (reported) return
      reported = true
      onError(error)
    }
  }
}

const runAutomaticUpdate = createAutomaticUpdater()

/**
 * The check stays silent: it only moves the status that the « Plus » row shows. A download that
 * fails puts the row back to its resting state; the next foreground tries again.
 */
const setStatus = (status: AppUpdateStatus) => getDefaultStore().set(appUpdateStatusAtom, status)

export const useAutomaticUpdates = () => {
  useEffect(() => {
    if (__DEV__ || !areAutomaticUpdatesEnabled) return

    const attempt = () =>
      void runAutomaticUpdate({
        updates: Updates,
        onDownloading: () => setStatus('downloading'),
        onReady: () => setStatus('ready'),
        onFailed: () => {
          if (getDefaultStore().get(appUpdateStatusAtom) === 'downloading') setStatus('idle')
        },
        onError: error => {
          const errorCode = updateErrorCode(error)
          appLogger.captureError(
            'startup',
            'automatic_update.failed',
            error,
            errorCode ? { errorCode } : undefined
          )
        },
        onRetry: () => appLogger.info('startup', 'automatic_update.retry'),
      })

    attempt()
    // The AppState subscription is an external system whose lifecycle follows this component:
    // https://react.dev/learn/synchronizing-with-effects#step-3-add-cleanup-if-needed
    const subscription = AppState.addEventListener('change', appState => {
      if (appState === 'active') attempt()
    })
    return () => subscription.remove()
  }, [])
}
