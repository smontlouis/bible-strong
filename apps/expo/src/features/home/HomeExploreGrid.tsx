import { Image, type ImageSource } from 'expo-image'
import { useTranslation } from 'react-i18next'
import HorizontalControlScrollView from '~common/HorizontalControlScrollView'
import Link, { type LinkProps } from '~common/Link'
import Box from '~common/ui/Box'
import Text from '~common/ui/Text'
import { useComputedPlanItems } from '~features/plans/plan.hooks'
import useLanguage from '~helpers/useLanguage'
import type { MainStackProps } from '~navigation/type'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import { HOME_GUTTER, HomeGrid, useHomeLayout } from './homeLayout'

/** Width of a card in the row that scrolls on a phone. */
const PHONE_CARD_WIDTH = 168
/** Height of the illustration above the title: a phone card, and a card of a wider home. */
const PHONE_ART_HEIGHT = 124
const WIDE_ART_HEIGHT = 150
type ExploreCard = {
  id: string
  title: string
  /** Read aloud with the title; the card itself shows the title alone. */
  hint: string
  /** A square flat illustration, cropped to the card; faces sit in its upper part. */
  image: ImageSource
  link: Pick<LinkProps<keyof MainStackProps>, 'route' | 'params' | 'onPress'>
}

/** Keeps the faces of the illustrations in view when the card crops them. */
const ART_POSITION = { left: '50%', top: '22%' } as const

/**
 * Editorial entries of the home, all in the same card: a flat illustration (docs/design/illustrations.md)
 * and the title under it. A phone scrolls them in one row; a wider home lays them out two by two.
 */
const HomeExploreGrid = () => {
  const { t } = useTranslation()
  const { wide } = useHomeLayout()
  const lang = useLanguage()
  const pushRoute = usePushRouteOnce()
  const plans = useComputedPlanItems()
  const bibleProjectPlan = plans.find(
    plan => plan.id === (lang === 'fr' ? 'bible-project-plan' : 'bible-project-plan-en')
  )

  const cards: ExploreCard[] = [
    {
      id: 'videos',
      title: t('passageMediaLibrary.title'),
      hint: t('passageMediaLibrary.heading'),
      image: require('~assets/images/home/explore/courses-videos.webp'),
      link: { onPress: () => pushRoute({ pathname: '/(library)/passage-media' }) },
    },
    {
      id: 'timeline',
      title: t('La Chronologie biblique'),
      hint: t('newTab.timelineDescription'),
      image: require('~assets/images/home/explore/timeline.webp'),
      link: { route: 'TimelineHome' },
    },
    ...(bibleProjectPlan
      ? [
          {
            id: 'bible-project',
            title: t('home.learning.bibleProjectPlan'),
            hint: t('readingPlans.readAtYourPace'),
            image: require('~assets/images/home/explore/bible-project.webp'),
            link: {
              route: 'Plan',
              params: { planId: bibleProjectPlan.id, plan: bibleProjectPlan },
            },
          } satisfies ExploreCard,
        ]
      : []),
    {
      id: 'meditations',
      title: t('home.meditations.collections'),
      hint: t('dailyReading.howItWorks'),
      image: require('~assets/images/home/explore/meditations.webp'),
      link: { onPress: () => pushRoute({ pathname: '/daily-reading' }) },
    },
  ]

  const items = cards.map(card => (
    <Link
      key={card.id}
      {...card.link}
      accessibilityLabel={card.title}
      accessibilityHint={card.hint}
      className="rounded-[16px] bg-surface overflow-hidden"
      style={wide ? undefined : { width: PHONE_CARD_WIDTH }}
    >
      <Image
        source={card.image}
        contentFit="cover"
        contentPosition={ART_POSITION}
        accessible={false}
        style={{ width: '100%', height: wide ? WIDE_ART_HEIGHT : PHONE_ART_HEIGHT }}
      />
      {/* Room for two lines of title, so the cards of a row keep one height. */}
      <Box className="px-[12px] pt-[10px] pb-[12px] min-h-[60px]">
        <Text className="text-[15px] leading-[19px] font-bold" numberOfLines={2}>
          {card.title}
        </Text>
      </Box>
    </Link>
  ))

  return wide ? (
    <HomeGrid columns={2}>{items}</HomeGrid>
  ) : (
    <HorizontalControlScrollView
      horizontal
      accessibilityLabel={t('home.explore')}
      showsHorizontalScrollIndicator={false}
      style={{ overflow: 'visible' }}
      contentContainerStyle={{ paddingHorizontal: HOME_GUTTER, gap: 12 }}
    >
      {items}
    </HorizontalControlScrollView>
  )
}

export default HomeExploreGrid
