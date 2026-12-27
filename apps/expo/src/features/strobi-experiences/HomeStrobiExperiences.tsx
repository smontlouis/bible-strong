import { useTranslation } from 'react-i18next'
import { useSelector } from 'react-redux'
import Link from '~common/Link'
import Text from '~common/ui/Text'
import HomeSectionTitle from '~features/home/HomeSectionTitle'
import HomeSeeAllTile from '~features/home/HomeSeeAllTile'
import { HomeGrid, useHomeLayout } from '~features/home/homeLayout'
import HomeRow from '~features/home/HomeRow'
import { useAssistantAccessible } from '~features/study-assistant/assistantConfig'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import { selectUserLoginInfo } from '~redux/selectors/user'
import { ExperienceCard } from './ExperienceCard'
import { HOME_EXPERIENCE_IDS } from './experiences'

/** A row that scrolls on a phone, as wide as the Explorer cards, two by two from 520. */
const PHONE_CARD_WIDTH = 168
const PHONE_ART_HEIGHT = 124
const WIDE_ART_HEIGHT = 150

export const STROBI_EXPERIENCES_PATH = '/strobi-experiences'

/**
 * « Avec Strobi » on the home, after Explorer: four experiences, then the way to all eight.
 * Shown to the readers who see Strobi (Remote Config `assistant_open`, like the rest of Strobi).
 */
export default function HomeStrobiExperiences() {
  const { t } = useTranslation()
  const { id } = useSelector(selectUserLoginInfo)
  const shown = useAssistantAccessible(id)
  const { wide } = useHomeLayout()
  const pushRoute = usePushRouteOnce()
  if (!shown) return null
  const seeAll = () => pushRoute({ pathname: STROBI_EXPERIENCES_PATH })
  return (
    <>
      <HomeSectionTitle
        title={t('strobiExperiences.title')}
        action={
          <Link
            onPress={seeAll}
            accessibilityRole="button"
            accessibilityLabel={`${t('strobiExperiences.seeAll')} · ${t('strobiExperiences.title')}`}
            className="py-[12px]"
          >
            <Text className="text-link text-[13px] font-bold">{t('strobiExperiences.seeAll')}</Text>
          </Link>
        }
      />
      {wide ? (
        // Two by two, the title's « Tout voir » is the way to the others.
        <HomeGrid columns={2}>
          {HOME_EXPERIENCE_IDS.map(experience => (
            <ExperienceCard key={experience} id={experience} artHeight={WIDE_ART_HEIGHT} />
          ))}
        </HomeGrid>
      ) : (
        <HomeRow label={t('strobiExperiences.title')}>
          {HOME_EXPERIENCE_IDS.map(experience => (
            <ExperienceCard
              key={experience}
              id={experience}
              artHeight={PHONE_ART_HEIGHT}
              width={PHONE_CARD_WIDTH}
            />
          ))}
          <HomeSeeAllTile
            hint={t('strobiExperiences.seeAllHint')}
            width={PHONE_CARD_WIDTH * 0.75}
            onPress={seeAll}
          />
        </HomeRow>
      )}
    </>
  )
}
