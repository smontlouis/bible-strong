import { useTranslation } from 'react-i18next'
import Box, { TouchableBox } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import SheetWell from '~common/ui/SheetWell'
import Text from '~common/ui/Text'
import type { Version } from '~helpers/bibleVersions'
import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'
import { READING_PROFILE_LABEL_KEYS, useFavoriteBibleVersions } from './versionPreferences'

/** Adds the version to « Mes versions », at the top of the version selector, or takes it out. */
export const VersionFavoriteButton = ({ versionId }: { versionId: string }) => {
  const { t } = useTranslation()
  const theme = useTheme()
  const { isFavorite, toggleFavorite } = useFavoriteBibleVersions()
  const favorite = isFavorite(versionId)

  return (
    <TouchableBox
      className="border-continuous overflow-hidden items-center justify-center rounded-full"
      accessibilityRole="button"
      accessibilityState={{ selected: favorite }}
      accessibilityLabel={t(
        favorite ? 'versionCatalog.removeFavorite' : 'versionCatalog.addFavorite'
      )}
      onPress={() => toggleFavorite(versionId)}
      style={{
        width: 44,
        height: 44,
        backgroundColor: favorite ? colorWithOpacity(theme.colors.primary, 0.14) : undefined,
      }}
    >
      <FeatherIcon name="star" size={20} color={favorite ? 'primary' : 'tertiary'} />
    </TouchableBox>
  )
}

/** The translation's style, and what it means for the reader. */
export const VersionReadingStyle = ({
  version,
  className,
}: {
  version: Version
  className?: string
}) => {
  const { t } = useTranslation()
  if (!version.readingProfile) return null
  const labelKey = READING_PROFILE_LABEL_KEYS[version.readingProfile]

  return (
    <SheetWell className={className}>
      <Box className="overflow-hidden border-continuous p-[14px] gap-[4px]">
        <Text className="text-grey text-[12px]">{t('versionCatalog.readingStyle')}</Text>
        <Text className="text-[15px] font-semibold">{t(labelKey)}</Text>
        <Text className="text-[14px] leading-[20px] text-grey mt-[2px]">
          {t(`${labelKey}.description`)}
        </Text>
      </Box>
    </SheetWell>
  )
}
