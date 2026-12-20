import { Image } from 'expo-image'
import { useTranslation } from 'react-i18next'
import Header from '~common/Header'
import Link from '~common/Link'
import Box from '~common/ui/Box'
import Button from '~common/ui/Button'
import Container from '~common/ui/Container'
import { ListSectionTitle } from '~common/ui/ListSection'
import ScrollView from '~common/ui/ScrollView'
import Text from '~common/ui/Text'
import { HOME_GUTTER, HOME_MAX_WIDTH, HomeGrid, HomeLayout } from '~features/home/homeLayout'
import { useAppResourceLanguage } from '~helpers/useLanguage'
import { useTheme } from '~themes/ThemeProvider'
import { titleFontStyle } from '~themes/styleValues'
import { ExperienceCard } from './ExperienceCard'
import {
  EXPERIENCE_FAMILIES,
  experienceKeys,
  experiencesOfFamily,
  familyKey,
  FEATURED_EXPERIENCE_ID,
} from './experiences'
import { EXPERIENCE_PAINTINGS, PAINTING_POSITION } from './experiencePaintings'
import { launchStrobiExperience } from './launchExperience'

const FEATURED_ART_HEIGHT = 220
const CARD_ART_HEIGHT = 124

/** « À la une »: the hub's large card, its painting above, a button to start. */
function FeaturedExperience() {
  const { t } = useTranslation()
  const theme = useTheme()
  const language = useAppResourceLanguage()
  const id = FEATURED_EXPERIENCE_ID
  const title = t(experienceKeys(id).title)
  const start = () => launchStrobiExperience(id, t, language)
  return (
    <Box className="mx-[20px] rounded-[24px] bg-surface overflow-hidden">
      <Link
        onPress={start}
        accessibilityRole="button"
        accessibilityLabel={`${t('strobiExperiences.featured')} · ${title}`}
        accessibilityHint={t('strobiExperiences.cardHint')}
      >
        <Image
          source={EXPERIENCE_PAINTINGS[id]}
          contentFit="cover"
          contentPosition={PAINTING_POSITION}
          accessible={false}
          style={{ width: '100%', height: FEATURED_ART_HEIGHT }}
        />
      </Link>
      <Box className="flex-row items-end justify-between gap-[12px] px-[16px] pt-[14px] pb-[16px]">
        <Box className="shrink">
          <Text className="text-grey text-[13px]">{t('strobiExperiences.featured')}</Text>
          <Text className="mt-[2px] text-[23px]" style={titleFontStyle(theme)}>
            {title}
          </Text>
        </Box>
        <Button
          small
          onPress={start}
          accessibilityLabel={`${t('strobiExperiences.start')} · ${title}`}
        >
          {t('strobiExperiences.start')}
        </Button>
      </Box>
    </Box>
  )
}

/**
 * Every Strobi experience (« Tout voir » of the home): the featured one, then the three
 * families, each two by two. A hub page: the canvas, cards in the house style.
 */
export default function StrobiExperiencesScreen() {
  const { t } = useTranslation()
  return (
    <Container className="bg-canvas">
      <Header hasBackButton title={t('strobiExperiences.title')} />
      <ScrollView backgroundColor="canvas" contentContainerStyle={{ maxWidth: HOME_MAX_WIDTH }}>
        <HomeLayout>
          <FeaturedExperience />
          {EXPERIENCE_FAMILIES.map(family => (
            <Box key={family} className="pt-[28px]">
              <Box style={{ paddingHorizontal: HOME_GUTTER }}>
                <ListSectionTitle>{t(familyKey(family))}</ListSectionTitle>
              </Box>
              <HomeGrid columns={2}>
                {experiencesOfFamily(family).map(experience => (
                  <ExperienceCard
                    key={experience.id}
                    id={experience.id}
                    artHeight={CARD_ART_HEIGHT}
                  />
                ))}
              </HomeGrid>
            </Box>
          ))}
        </HomeLayout>
      </ScrollView>
    </Container>
  )
}
