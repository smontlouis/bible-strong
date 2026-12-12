import { useStore } from 'react-redux'

import AccountMigrationModal from '~features/migrations/AccountMigrationModal'
import { usePremiumIdentity } from '~features/premium/usePremiumIdentity'
import { useAccountLanguage } from '~helpers/useAccountLanguage'
import { canStartRemoteHydration } from '~helpers/accountEntry'
import { useAccountMigrations } from '~helpers/useAccountMigrations'
import useInitFireAuth from '~helpers/useInitFireAuth'
import useLiveUpdates from '~helpers/useLiveUpdates'
import useLogin from '~helpers/useLogin'
import { useRemoteConfig } from '~helpers/useRemoteConfig'
import type { RootState } from '~redux/modules/reducer'
import { useTabGroupsSync } from '~state/useTabGroupsSync'
import { useActivityJournalSync } from '~features/reading-journal/useActivityJournalSync'

const InitHooks = () => {
  const accountEntryState = useInitFireAuth()
  const store = useStore<RootState>()
  const { isLogged, isSessionLost, user } = useLogin()
  const hydrationEnabled = canStartRemoteHydration(accountEntryState)
  const accountMigrations = useAccountMigrations({
    getCurrentState: store.getState,
    activeUserId: isLogged && hydrationEnabled ? user.id : undefined,
  })

  useLiveUpdates({
    enabled: hydrationEnabled,
    runBeforeSync: accountMigrations.runBeforeSync,
    resumeToken: accountMigrations.resumeToken,
  })
  // While the session is lost nothing comes from the server, and local changes wait in the queue.
  // The reading journal of the current year (ADR-0128).
  useActivityJournalSync({ enabled: hydrationEnabled && accountMigrations.isAccountSyncReady })
  useTabGroupsSync({
    incomingEnabled: hydrationEnabled && accountMigrations.isAccountSyncReady && !isSessionLost,
    outgoingEnabled: (hydrationEnabled && accountMigrations.isAccountWriteReady) || isSessionLost,
  })
  usePremiumIdentity()
  useAccountLanguage()
  useRemoteConfig()

  return (
    <AccountMigrationModal
      presentation={accountMigrations.presentation}
      isActionPending={accountMigrations.isActionPending}
      onConfirm={accountMigrations.confirm}
      onRetry={accountMigrations.retry}
      onContinue={accountMigrations.continueAfterFailure}
    />
  )
}

export default InitHooks
