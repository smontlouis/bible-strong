import { isStrongCapableBibleVersion } from '~helpers/strongBiblePublications'
import { isInterlinearCapableBibleVersion } from '~helpers/interlinearBiblePublications'
import StrongMark from './StrongMark'
import VersionAudioMark from '~features/bible-audio/ui/VersionAudioMark'
import InterlinearShortcut from './InterlinearShortcut'
import { twMerge } from '~common/ui/classNames'

import React from 'react'
import { TouchableOpacity } from 'react-native'
import { PanelNavigationContext } from '~common/ContextualPanel/NavigationContext'
import { VersionFavoriteButton, VersionReadingStyle } from './VersionDetails'
import { useTranslation } from 'react-i18next'
import Box from '~common/ui/Box'
import Checkbox from '~common/ui/Checkbox'
import { FeatherIcon } from '~common/ui/Icon'
import { ListSeparator } from '~common/ui/ListSection'
import Text from '~common/ui/Text'
import { useResourceAccess } from '~features/resources/resourceAccess'
import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'
import type { Props } from './VersionSelectorItem'

const ROW_PADDING_LEFT = 20
const CHECKBOX_SLOT = 42

const VersionSelectorItem = ({
  version,
  isSelected,
  onChange,
  showSelectionCheckbox,
  showStrongIndex,
  selectionRequirement = 'bible',
  onOpenInterlinear,
  onOpenOfflineDetails,
}: Props) => {
  const { t } = useTranslation()
  const panelNavigation = React.useContext(PanelNavigationContext)
  // The web has no offline copy to manage: its « … » shows the version's style and its favourite
  const openDetails =
    onOpenOfflineDetails && panelNavigation?.openScreen
      ? () =>
          panelNavigation.openScreen?.({
            title: version.displayName || version.name,
            width: 380,
            headerRight: <VersionFavoriteButton versionId={version.id} />,
            content: () => (
              <Box className="overflow-hidden border-continuous gap-[12px] p-[4px]">
                {version.c ? <Text className="text-grey text-[13px]">{version.c}</Text> : null}
                <VersionReadingStyle version={version} />
              </Box>
            ),
          })
      : undefined
  const theme = useTheme()
  const resources = useResourceAccess()
  const identity =
    selectionRequirement === 'strong'
      ? ({ kind: 'strong-bible-index', versionId: version.id } as const)
      : ({ kind: 'bible-text', versionId: version.id } as const)
  const available = resources.capabilities.getOnlineAccess(identity).status === 'remotely-readable'
  const showInterlinearCapability = showStrongIndex && isInterlinearCapableBibleVersion(version.id)

  return (
    // With a checkbox, the box says a version is chosen: the row takes no tint.
    <Box
      className="border-continuous overflow-hidden"
      style={{
        backgroundColor:
          isSelected && !showSelectionCheckbox
            ? colorWithOpacity(theme.colors.primary, 0.12)
            : undefined,
      }}
    >
      <Box className="overflow-hidden border-continuous flex-row items-center">
        <TouchableOpacity
          style={{ flex: 1 }}
          accessibilityRole={showSelectionCheckbox ? 'checkbox' : 'button'}
          accessibilityState={{
            ...(showSelectionCheckbox ? { checked: Boolean(isSelected) } : {}),
            disabled: !available,
          }}
          disabled={!available}
          onPress={() => onChange?.(version.id)}
        >
          <Box
            className="border-continuous overflow-hidden min-h-[72px] flex-row items-center pr-[20px] py-[12px]"
            style={{ paddingLeft: ROW_PADDING_LEFT, opacity: available ? 1 : 0.42 }}
          >
            {showSelectionCheckbox && (
              <Box
                className="overflow-hidden border-continuous items-center justify-center"
                style={{ width: CHECKBOX_SLOT }}
              >
                <Checkbox checked={Boolean(isSelected)} size={22} />
              </Box>
            )}
            <Box className="overflow-hidden border-continuous flex-[1]">
              <Text
                className={twMerge(
                  isSelected ? 'text-link' : 'text-default',
                  'text-[12px] opacity-[0.5] font-bold'
                )}
              >
                {version.id}
              </Text>
              <Box className="flex-row items-center gap-[5px] flex-wrap">
                <Text
                  className={twMerge(
                    isSelected ? 'text-link' : 'text-default',
                    'text-[16px] shrink'
                  )}
                >
                  {version.displayName || version.name}
                </Text>
                {version.isFavoriteEntry && (
                  <Box accessibilityLabel={t('versionCatalog.favorite')}>
                    <FeatherIcon name="star" size={13} color="primary" />
                  </Box>
                )}
                <VersionAudioMark version={version.id} />
                {(showStrongIndex || selectionRequirement === 'strong') &&
                  isStrongCapableBibleVersion(version.id) && <StrongMark passive />}
              </Box>
              {showInterlinearCapability && (
                <Text className="text-[13px] leading-[18px] text-tertiary mt-[2px]">
                  {t('versionSelector.interlinearDescription')}
                </Text>
              )}
              {version.c ? (
                <Text className="text-tertiary text-[10px]" numberOfLines={1}>
                  {version.c}
                </Text>
              ) : null}
            </Box>
            {(isSelected || !available) && (
              <Box className="overflow-hidden border-continuous w-[42px] items-center justify-center">
                <FeatherIcon name={available ? 'check' : 'slash'} size={18} />
              </Box>
            )}
          </Box>
        </TouchableOpacity>
        {openDetails && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t('versionCatalog.details', { version: version.id })}
            onPress={openDetails}
            style={{
              width: 44,
              height: 44,
              alignItems: 'center',
              justifyContent: 'center',
              marginRight: 8,
            }}
          >
            <FeatherIcon name="more-horizontal" size={18} />
          </TouchableOpacity>
        )}
      </Box>
      {/* Beside the row's button, not inside it: a web button cannot hold another one */}
      {showInterlinearCapability && onOpenInterlinear && available && (
        <Box className="overflow-visible border-continuous px-[20px] pb-[14px] mt-[-4px]">
          <InterlinearShortcut onPress={() => onOpenInterlinear(version.id)} />
        </Box>
      )}
      <ListSeparator
        inset={showSelectionCheckbox ? ROW_PADDING_LEFT + CHECKBOX_SLOT : ROW_PADDING_LEFT}
        overlay
      />
    </Box>
  )
}

export default VersionSelectorItem
