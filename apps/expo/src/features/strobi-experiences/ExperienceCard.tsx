import { Image } from 'expo-image'
import { useTranslation } from 'react-i18next'
import Link from '~common/Link'
import Box from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { useAppResourceLanguage } from '~helpers/useLanguage'
import { experienceKeys, type StrobiExperienceId } from './experiences'
import { EXPERIENCE_PAINTINGS, PAINTING_POSITION } from './experiencePaintings'
import { launchStrobiExperience } from './launchExperience'

/** Room for two lines of title, so the cards of a row keep one height. */
const TITLE_HEIGHT = 60

/**
 * One experience as the home's cards show an entry: the illustration cropped on top, the
 * title under it on the card's surface. A tap opens Strobi on the experience.
 */
export function ExperienceCard({
  id,
  artHeight,
  width,
}: {
  id: StrobiExperienceId
  artHeight: number
  /** A fixed width in a row that scrolls; a grid cell fills its column. */
  width?: number
}) {
  const { t } = useTranslation()
  const language = useAppResourceLanguage()
  const title = t(experienceKeys(id).title)
  return (
    <Link
      onPress={() => launchStrobiExperience(id, t, language)}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={t('strobiExperiences.cardHint')}
      className="rounded-[16px] bg-surface overflow-hidden"
      style={width ? { width } : undefined}
    >
      <Image
        source={EXPERIENCE_PAINTINGS[id]}
        contentFit="cover"
        contentPosition={PAINTING_POSITION}
        accessible={false}
        style={{ width: '100%', height: artHeight }}
      />
      <Box className="px-[12px] pt-[10px] pb-[12px]" style={{ minHeight: TITLE_HEIGHT }}>
        <Text className="text-[15px] leading-[19px] font-bold" numberOfLines={2}>
          {title}
        </Text>
      </Box>
    </Link>
  )
}

/** The tile that ends the home's row: the way to every experience. */
export function SeeAllExperiencesTile({
  artHeight,
  width,
  onPress,
}: {
  artHeight: number
  width: number
  onPress: () => void
}) {
  const { t } = useTranslation()
  return (
    <Link
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('strobiExperiences.seeAll')}
      accessibilityHint={t('strobiExperiences.seeAllHint')}
      className="rounded-[16px] bg-surface items-center justify-center gap-[10px]"
      style={{ width, height: artHeight + TITLE_HEIGHT }}
    >
      <Box className="w-[44px] h-[44px] rounded-full bg-light-grey items-center justify-center">
        <FeatherIcon name="chevron-right" size={22} color="primary" />
      </Box>
      <Text className="text-link text-[15px] font-bold">{t('strobiExperiences.seeAll')}</Text>
    </Link>
  )
}
