import { getVersionCreditLine } from '~helpers/bibleVersionRights'
import { isStrongCapableBibleVersion } from '~helpers/strongBiblePublications'
import { isInterlinearCapableBibleVersion } from '~helpers/interlinearBiblePublications'
import VersionTags, { VersionTagLine, useVersionTags } from './VersionTags'
import InterlinearShortcut from './InterlinearShortcut'
import { twMerge } from '~common/ui/classNames'

import React from 'react'
import { TouchableOpacity } from 'react-native'
import { PanelNavigationContext } from '~common/ContextualPanel/NavigationContext'
import { VersionFavoriteButton, VersionReadingStyle, VersionRightsDetails } from './VersionDetails'
import { useTranslation } from 'react-i18next'
import Box from '~common/ui/Box'
import Checkbox from '~common/ui/Checkbox'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { useResourceAccess } from '~features/resources/resourceAccess'
import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'
import { RepeatedVersionContext } from './RepeatedVersionContext'
import type { Props } from './VersionSelectorItem'
import './version-row.css'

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
  const creditLine = getVersionCreditLine(version, t)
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
                <VersionTagLine
                  version={version}
                  strong={isStrongCapableBibleVersion(version.id)}
                  interlinear={isInterlinearCapableBibleVersion(version.id)}
                />
                {creditLine ? <Text className="text-grey text-[13px]">{creditLine}</Text> : null}
                <VersionReadingStyle version={version} />
                <VersionRightsDetails version={version} />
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
  const tags = useVersionTags(version, {
    strong:
      (showStrongIndex || selectionRequirement === 'strong') &&
      isStrongCapableBibleVersion(version.id),
    interlinear: showInterlinearCapability,
  })

  // Chosen, it is tinted once: its row under its language, below the favourites, keeps the check
  const isRepeated = React.useContext(RepeatedVersionContext)
  const isTinted = Boolean(isSelected) && !showSelectionCheckbox && !isRepeated

  return (
    <Box
      dataSet={{ versionRow: isSelected ? 'selected' : 'idle', versionId: version.id }}
      className="border-continuous overflow-hidden mx-[8px] mb-[1px] rounded-[8px]"
      style={
        isTinted ? { backgroundColor: colorWithOpacity(theme.colors.primary, 0.12) } : undefined
      }
    >
      <Box className="overflow-hidden border-continuous flex-row items-center">
        <TouchableOpacity
          style={{ flex: 1 }}
          accessibilityRole={showSelectionCheckbox ? 'checkbox' : 'button'}
          aria-checked={showSelectionCheckbox ? Boolean(isSelected) : undefined}
          aria-pressed={showSelectionCheckbox ? undefined : Boolean(isSelected)}
          disabled={!available}
          onPress={() => onChange?.(version.id)}
        >
          <Box
            className="border-continuous overflow-hidden min-h-[50px] flex-row items-center gap-[10px] px-[8px] py-[7px]"
            style={{ opacity: available ? 1 : 0.42 }}
          >
            {showSelectionCheckbox && <Checkbox checked={Boolean(isSelected)} size={20} />}
            <Box className="overflow-hidden border-continuous flex-[1]">
              <Text
                className={twMerge(
                  'text-[14px] leading-[20px]',
                  isSelected && !showSelectionCheckbox && 'text-link font-semibold'
                )}
                numberOfLines={1}
              >
                {version.displayName || version.name}
              </Text>
              <Box className="flex-row items-center gap-[6px] h-[18px]">
                <Text className="text-[11px] leading-[16px] font-bold text-grey">{version.id}</Text>
                <VersionTags tags={tags} />
                {creditLine ? (
                  <Text
                    className="text-[11px] leading-[16px] text-grey flex-[1] min-w-[0px]"
                    numberOfLines={1}
                  >
                    {creditLine}
                  </Text>
                ) : null}
              </Box>
            </Box>
            {!available ? (
              <FeatherIcon name="slash" size={16} color="grey" />
            ) : isSelected && !showSelectionCheckbox ? (
              <FeatherIcon name="check" size={16} color="link" />
            ) : null}
          </Box>
        </TouchableOpacity>
        {openDetails && (
          <Box dataSet={{ versionRowMore: 'true' }} className="mr-[8px]">
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={t('versionCatalog.details', { version: version.id })}
              onPress={openDetails}
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <FeatherIcon name="more-horizontal" size={16} color="grey" />
            </TouchableOpacity>
          </Box>
        )}
      </Box>
      {/* Beside the row's button, not inside it: a web button cannot hold another one */}
      {showInterlinearCapability && onOpenInterlinear && available && (
        <Box className="overflow-visible border-continuous px-[8px] pt-[2px] pb-[10px]">
          <InterlinearShortcut onPress={() => onOpenInterlinear(version.id)} />
        </Box>
      )}
    </Box>
  )
}

export default VersionSelectorItem
