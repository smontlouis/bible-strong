import { useTranslation } from 'react-i18next'
import { ActivityIndicator } from 'react-native'

import Box from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import { ListRow } from '~common/ui/ListSection'
import Text from '~common/ui/Text'
import { useTheme } from '~themes/ThemeProvider'

import type { AppUpdateCheck } from './useAppUpdateCheck'

/**
 * « Vérifier les mises à jour », which also tells where the update stands: checking, downloading,
 * then ready with « Redémarrer ». The automatic check of each launch moves it too, in silence.
 */
const AppUpdateRow = ({ appUpdate }: { appUpdate: AppUpdateCheck }) => {
  const { t } = useTranslation()
  const theme = useTheme()
  const { status = 'idle', check, restart } = appUpdate
  const spinner = <ActivityIndicator size="small" color={theme.colors.grey} />

  if (status === 'ready' && restart) {
    return (
      <ListRow
        onPress={restart}
        accessibilityLabel={`${t('app.updateReadyToInstall')}, ${t('app.updateRestart')}`}
        icon={<FeatherIcon name="download" size={18} color="success" />}
        iconTint="success"
        badge
        label={t('app.updateReadyToInstall')}
        trailing={
          <Box className="rounded-full bg-primary px-[12px] py-[6px]">
            <Text className="text-[13px] font-bold text-reverse">{t('app.updateRestart')}</Text>
          </Box>
        }
      />
    )
  }

  if (
    status === 'checking' ||
    status === 'downloading' ||
    (!appUpdate.status && appUpdate.isChecking)
  ) {
    return (
      <ListRow
        disabled
        icon={spinner}
        label={status === 'downloading' ? t('app.updateDownloading') : t('app.updateChecking')}
        hasChevron={false}
      />
    )
  }

  // A tap after « à jour » or after a failure looks again.
  return (
    <ListRow
      onPress={check}
      icon={
        <FeatherIcon
          name={
            status === 'upToDate' ? 'check' : status === 'error' ? 'alert-circle' : 'refresh-cw'
          }
          size={18}
          color={status === 'upToDate' ? 'success' : 'grey'}
        />
      }
      iconTint={status === 'upToDate' ? 'success' : undefined}
      label={
        status === 'upToDate'
          ? t('app.noUpdateAvailable')
          : status === 'error'
            ? t('app.updateError')
            : t('app.checkForUpdates')
      }
      description={status === 'error' ? t('app.updateTryAgain') : undefined}
      hasChevron={false}
    />
  )
}

export default AppUpdateRow
