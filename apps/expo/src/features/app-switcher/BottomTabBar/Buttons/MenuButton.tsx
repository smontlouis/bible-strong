import React from 'react'
import { useTranslation } from 'react-i18next'
import { FeatherIcon } from '~common/ui/Icon'
import NotificationDot from '~common/ui/NotificationDot'
import { useAvailableUpdatesIndicator } from '~features/resources/useAvailableUpdates'
import { useUnseenNews } from '~features/news/useNews'
import { useIsAppUpdateReady } from '~features/settings/appUpdateStatus'
import Box, { TouchableBox } from '../../../../common/ui/Box'
import { TAB_ICON_SIZE } from '../../utils/constants'
const MenuButton = ({ openMenu }: { openMenu: () => void }) => {
  const { t } = useTranslation()
  const { hasUnseenUpdates } = useAvailableUpdatesIndicator()
  const hasNews = useUnseenNews().length > 0
  const isAppUpdateReady = useIsAppUpdateReady()

  return (
    <TouchableBox
      className="overflow-hidden border-continuous items-center justify-center"
      onPress={openMenu}
      accessibilityRole="button"
      accessibilityLabel={
        isAppUpdateReady
          ? t('accessibility.mainMenuWithAppUpdate')
          : hasUnseenUpdates
            ? t('accessibility.mainMenuWithUpdates')
            : hasNews
              ? t('accessibility.mainMenuWithNews')
              : t('accessibility.mainMenu')
      }
      style={{ ...(TAB_ICON_SIZE ? { width: TAB_ICON_SIZE, height: TAB_ICON_SIZE } : {}) }}
    >
      <Box>
        <FeatherIcon name="more-horizontal" size={28} color="tertiary" />
        {(hasUnseenUpdates || hasNews || isAppUpdateReady) && (
          <NotificationDot style={{ position: 'absolute', top: 2, right: -3 }} />
        )}
      </Box>
    </TouchableBox>
  )
}

export default MenuButton
