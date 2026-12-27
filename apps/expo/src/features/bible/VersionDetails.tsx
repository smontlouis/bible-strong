import { useTranslation } from 'react-i18next'
import { Linking } from 'react-native'
import Box, { TouchableBox } from '~common/ui/Box'
import SheetWell from '~common/ui/SheetWell'
import Text from '~common/ui/Text'
import { getSiteName, getVersionLicence } from '~helpers/bibleVersionRights'
import type { Version } from '~helpers/bibleVersions'
import FavoriteStar from './FavoriteStar'
import { READING_PROFILE_LABEL_KEYS, useFavoriteBibleVersions } from './versionPreferences'

/** Adds the version to « Mes versions », at the top of the version selector, or takes it out. */
export const VersionFavoriteButton = ({ versionId }: { versionId: string }) => {
  const { t } = useTranslation()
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
      style={{ width: 44, height: 44 }}
    >
      <FavoriteStar size={22} filled={favorite} />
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

const RightsRow = ({ label, value, url }: { label: string; value: string; url?: string }) => (
  <Box className="flex-row items-center gap-[12px]">
    <Text className="text-[14px] text-grey">{label}</Text>
    <Text
      className={`flex-[1] text-right text-[14px] ${url ? 'text-link' : 'text-default'}`}
      accessibilityRole={url ? 'link' : undefined}
      onPress={url ? () => void Linking.openURL(url).catch(() => {}) : undefined}
    >
      {value}
    </Text>
  </Box>
)

/** What the licences ask to show beyond the copyright line: their link, the changes, the source. */
export const VersionRightsDetails = ({
  version,
  className,
}: {
  version: Version
  className?: string
}) => {
  const { t } = useTranslation()
  const { rights, sourceUrl } = version
  if (!rights && !sourceUrl) return null
  const licence = getVersionLicence(version, t)
  const notes = [
    rights?.notice,
    rights?.changes && t(`versionRights.changes.${rights.changes}`),
    rights?.draft && t('versionRights.draftNotice'),
  ].filter((note): note is string => Boolean(note))

  return (
    <SheetWell className={className}>
      <Box className="overflow-hidden border-continuous p-[14px] gap-[8px]">
        <Text className="text-grey text-[12px]">{t('versionRights.title')}</Text>
        {licence && (
          <RightsRow label={t('versionRights.licence')} value={licence.label} url={licence.url} />
        )}
        {rights?.publisherUrl && (
          <RightsRow
            label={t('versionRights.publisher')}
            value={getSiteName(rights.publisherUrl)}
            url={rights.publisherUrl}
          />
        )}
        {sourceUrl && (
          <RightsRow
            label={t('versionRights.source')}
            value={getSiteName(sourceUrl)}
            url={sourceUrl}
          />
        )}
        {notes.map(note => (
          <Text key={note} className="text-[13px] leading-[18px] text-grey">
            {note}
          </Text>
        ))}
      </Box>
    </SheetWell>
  )
}
