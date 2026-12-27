import * as Icon from '@expo/vector-icons'
import * as Font from 'expo-font'
import * as Speech from 'expo-speech'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { AppState, AppStateStatus, Platform } from 'react-native'
import { runAfterInteractions } from '~helpers/runAfterInteractions'
import { useDispatch, useStore } from 'react-redux'
import { getDefaultStore } from 'jotai/vanilla'

import {
  resetMigrationProgressFromOutsideReact,
  setMigrationProgressFromOutsideReact,
} from 'src/state/migration'
import { bibleDataRefreshSignalAtom } from '~state/app'
import MigrationModal from '~common/MigrationModal'
import AccountMigrationModal from '~features/migrations/AccountMigrationModal'
import { useAppRatingCheck } from '~features/app-rating/useAppRatingCheck'
import { useStudyLinksOfflineCopy } from '~features/resources/useStudyLinksOfflineCopy'
import { useBookIntroductionsOfflineCopy } from '~features/resources/useBookIntroductionsOfflineCopy'
import { useChapterIntroductionsOfflineCopy } from '~features/resources/useChapterIntroductionsOfflineCopy'
import { usePremiumIdentity } from '~features/premium/usePremiumIdentity'
import { useAccountLanguage } from '~helpers/useAccountLanguage'
import { autoBackupManager } from '~helpers/AutoBackupManager'
import { migrateBibleJsonToSqlite, needsBibleMigration } from '~helpers/bibleMigration'
import { checkBiblesDbHealth, openBiblesDb, resetBiblesDb } from '~helpers/biblesDb'
import { checkDatabasesStorage } from '~helpers/sqlite'
import { storage } from '~helpers/storage'
import { toast } from '~helpers/toast'
import useInitFireAuth from '~helpers/useInitFireAuth'
import useLogin from '~helpers/useLogin'
import useLiveUpdates from '~helpers/useLiveUpdates'
import { useAccountMigrations } from '~helpers/useAccountMigrations'
import type { RootState } from '~redux/modules/reducer'
import { useTabGroupsSync } from '~state/useTabGroupsSync'
import { useActivityJournalSync } from '~features/reading-journal/useActivityJournalSync'
import { reportPreviousAndroidExits } from '~helpers/androidExitReports'
import { resumePendingAnnotationMigration } from '~helpers/annotationMigrationJournal'
import { canStartRemoteHydration } from '~helpers/accountEntry'

export type InitHooksProps = Record<string, never>

const handleAppStateChange = async (nextAppState: AppStateStatus) => {
  if (nextAppState.match(/inactive|background/)) {
    console.log('[Common] App mode - background!')

    if (!(await Speech.isSpeakingAsync()) && Platform.OS === 'android') {
      try {
        // TODO Replace this library : @voximplant/react-native-foreground-service
        // await VIForegroundService.getInstance().stopService()
      } catch {}
    }
  }
}

let biblesDbOpenPromise: ReturnType<typeof openBiblesDb> | undefined
const ensureBiblesDbOpen = (): ReturnType<typeof openBiblesDb> => {
  if (!biblesDbOpenPromise) biblesDbOpenPromise = openBiblesDb()
  return biblesDbOpenPromise
}

// Late enough for the signed-in account to be on Sentry's scope, so a report matches a support mail.
const ANDROID_EXIT_REPORT_DELAY_MS = 10_000

const InitHooks = (_props: InitHooksProps) => {
  const accountEntryState = useInitFireAuth()
  const { t } = useTranslation()
  const dispatch = useDispatch()
  const store = useStore<RootState>()
  const { isLogged, isSessionLost, user } = useLogin()
  const accountEntryHydrationEnabled = canStartRemoteHydration(accountEntryState)
  const accountMigrations = useAccountMigrations({
    getCurrentState: store.getState,
    activeUserId: isLogged && accountEntryHydrationEnabled ? user.id : undefined,
    onWriteScopeOpened: async () => {
      await ensureBiblesDbOpen()
      await resumePendingAnnotationMigration()
    },
  })

  useEffect(() => {
    let disposed = false
    let migrationResetTimer: ReturnType<typeof setTimeout> | undefined

    // Initialize bibles.sqlite and run blocking migration if needed
    ensureBiblesDbOpen()
      .then(async () => {
        // Periodic health check — only run full PRAGMA quick_check once per week
        const HEALTH_CHECK_INTERVAL = 7 * 24 * 60 * 60 * 1000
        const lastCheck = storage.getNumber('biblesDbLastHealthCheck') || 0
        const needsFullCheck = Date.now() - lastCheck > HEALTH_CHECK_INTERVAL

        if (needsFullCheck) {
          const health = await checkBiblesDbHealth()
          storage.set('biblesDbLastHealthCheck', Date.now())
          if (health !== 'ok') {
            console.warn(`[InitHooks] Bibles DB health: ${health}, resetting...`)
            await resetBiblesDb()
            toast.warning(t('bible.error.databaseRecovered'))
            return // Skip migration — DB was just recreated empty
          }
        }

        if (!needsBibleMigration()) return

        let migrationModalShown = false
        const failedVersions = await migrateBibleJsonToSqlite((current, total, versionId) => {
          // Only show migration modal when files are actually found
          // (avoids showing empty modal on fresh install with 0 JSON files)
          if (!migrationModalShown) {
            migrationModalShown = true
            setMigrationProgressFromOutsideReact({
              isActive: true,
              type: 'bible',
              overallProgress: 0,
              message: '',
            })
          }
          setMigrationProgressFromOutsideReact({
            overallProgress: current / total,
            message: `${versionId} (${current}/${total})`,
            collectionsCompleted: current,
            totalCollections: total,
          })
        })

        if (!migrationModalShown) {
          // No files to migrate (fresh install) — nothing to show
          console.log('[InitHooks] Bible migration: no files found, skipping UI')
          return
        }

        if (failedVersions.length > 0) {
          setMigrationProgressFromOutsideReact({
            overallProgress: 1,
            message: `${failedVersions.length} version(s) non migrée(s)`,
          })

          // Even with failures, some Bibles may have migrated successfully
          // Increment signal to trigger Bible tabs reload
          const store = getDefaultStore()
          store.set(bibleDataRefreshSignalAtom, (c: number) => c + 1)

          if (disposed) return
          migrationResetTimer = setTimeout(() => {
            resetMigrationProgressFromOutsideReact()
            console.warn('[InitHooks] Bible migration completed with failures:', failedVersions)
          }, 3000)
        } else {
          setMigrationProgressFromOutsideReact({
            overallProgress: 1,
            message: 'Migration terminée !',
          })

          // Increment signal to trigger Bible tabs reload
          const store = getDefaultStore()
          store.set(bibleDataRefreshSignalAtom, (c: number) => c + 1)

          // Hide modal after showing success message
          if (disposed) return
          migrationResetTimer = setTimeout(() => {
            resetMigrationProgressFromOutsideReact()
            console.log('[InitHooks] Bible migration complete, Bible tabs reloaded')
          }, 2000)
        }
      })
      .catch(async err => {
        console.error('[InitHooks] Failed to open bibles.sqlite:', err)
        // Attempt recovery by resetting the DB
        try {
          await resetBiblesDb()
          toast.warning(t('bible.error.databaseRecovered'))
        } catch (resetErr) {
          console.error('[InitHooks] Recovery failed:', resetErr)
          toast.error(t('bible.error.databaseOpenFailed'))
        }
      })

    const event = AppState.addEventListener('change', handleAppStateChange)

    // Closures that Android caused (memory, frozen…) are invisible to Sentry otherwise (#684).
    const exitReportTimer =
      Platform.OS === 'android'
        ? setTimeout(reportPreviousAndroidExits, ANDROID_EXIT_REPORT_DELAY_MS)
        : undefined

    // Defer non-critical operations to after first interactions
    const deferred = runAfterInteractions(() => {
      // Check legacy database storage (renamed/duplicate cleanup)
      // Language-folder migration has already completed before the local migration gate.
      checkDatabasesStorage().catch(err =>
        console.error('[InitHooks] DB storage check failed:', err)
      )

      // Load custom fonts (deferred for performance)
      Font.loadAsync({
        ...Icon.Feather.font,
        ...Icon.Ionicons.font,
        'Literata Book': require('~assets/fonts/LiterataBook-Regular.otf'),
        FiraCode: require('~assets/fonts/FiraCode-Regular.otf'),
      }).catch(err => {
        console.error('Failed to load fonts:', err)
      })

      autoBackupManager.initialize().catch(err => {
        console.error('Failed to initialize AutoBackupManager:', err)
      })
    })

    return () => {
      disposed = true
      if (migrationResetTimer) clearTimeout(migrationResetTimer)
      if (exitReportTimer) clearTimeout(exitReportTimer)
      event.remove()
      deferred.cancel()
    }
  }, [dispatch, t])

  useLiveUpdates({
    enabled: accountEntryHydrationEnabled,
    runBeforeSync: accountMigrations.runBeforeSync,
    resumeToken: accountMigrations.resumeToken,
  })
  // While the session is lost nothing comes from the server, and local changes wait in the queue.
  // The reading journal of the current year (ADR-0128).
  useActivityJournalSync({
    enabled: accountEntryHydrationEnabled && accountMigrations.isAccountSyncReady,
  })
  useTabGroupsSync({
    incomingEnabled:
      accountEntryHydrationEnabled && accountMigrations.isAccountSyncReady && !isSessionLost,
    outgoingEnabled:
      (accountEntryHydrationEnabled && accountMigrations.isAccountWriteReady) || isSessionLost,
  })
  useAppRatingCheck()
  useStudyLinksOfflineCopy()
  useBookIntroductionsOfflineCopy()
  useChapterIntroductionsOfflineCopy()
  usePremiumIdentity()
  useAccountLanguage()

  return (
    <>
      <MigrationModal />
      <AccountMigrationModal
        presentation={accountMigrations.presentation}
        isActionPending={accountMigrations.isActionPending}
        onConfirm={accountMigrations.confirm}
        onRetry={accountMigrations.retry}
        onContinue={accountMigrations.continueAfterFailure}
      />
    </>
  )
}

export default InitHooks
