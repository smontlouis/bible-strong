import { Image, type ImageSource } from 'expo-image'
import { useTranslation } from 'react-i18next'
import Link, { type LinkProps } from '~common/Link'
import Box from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { useComputedPlanItems } from '~features/plans/plan.hooks'
import useLanguage from '~helpers/useLanguage'
import type { MainStackProps } from '~navigation/type'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'

export const EXPLORE_PATH = '/explore'

export type ExploreCardData = {
  id: string
  title: string
  /** Read aloud with the title; the card itself shows the title alone. */
  hint: string
  /** A square flat illustration, cropped to the card; faces sit in its upper part. */
  image?: ImageSource
  link: Pick<LinkProps<keyof MainStackProps>, 'route' | 'params' | 'onPress'>
  /** Shown in the home's row; every card is on the Explorer page. */
  onHome: boolean
}

/** Keeps the faces of the illustrations in view when the card crops them. */
const ART_POSITION = { left: '50%', top: '22%' } as const

/** Room for two lines of title, so the cards of a row keep one height. */
export const EXPLORE_TITLE_HEIGHT = 60

/**
 * Every editorial entry of the app, in the order of the Explorer page. The home shows those
 * marked `onHome`, then « Tout voir ».
 */
export const useExploreCards = (): ExploreCardData[] => {
  const { t } = useTranslation()
  const lang = useLanguage()
  const pushRoute = usePushRouteOnce()
  const plans = useComputedPlanItems()
  const bibleProjectPlan = plans.find(
    plan => plan.id === (lang === 'fr' ? 'bible-project-plan' : 'bible-project-plan-en')
  )
  const cards: (ExploreCardData | null)[] = [
    {
      id: 'videos',
      title: t('passageMediaLibrary.title'),
      hint: t('passageMediaLibrary.heading'),
      image: require('~assets/images/home/explore/courses-videos.webp'),
      link: { onPress: () => pushRoute({ pathname: '/(library)/passage-media' }) },
      onHome: true,
    },
    {
      id: 'timeline',
      title: t('La Chronologie biblique'),
      hint: t('newTab.timelineDescription'),
      image: require('~assets/images/home/explore/timeline.webp'),
      link: { route: 'TimelineHome' },
      onHome: true,
    },
    // In development only until its content is reviewed (ADR-0130); its illustration comes later.
    __DEV__
      ? {
          id: 'confessions',
          title: t('confessions.title'),
          hint: t('confessions.lead'),
          link: { onPress: () => pushRoute({ pathname: '/confessions' }) },
          onHome: true,
        }
      : null,
    {
      id: 'meditations',
      title: t('home.meditations.collections'),
      hint: t('dailyReading.howItWorks'),
      image: require('~assets/images/home/explore/meditations.webp'),
      link: { onPress: () => pushRoute({ pathname: '/daily-reading' }) },
      onHome: true,
    },
    bibleProjectPlan
      ? {
          id: 'bible-project',
          title: t('home.learning.bibleProjectPlan'),
          hint: t('readingPlans.readAtYourPace'),
          image: require('~assets/images/home/explore/bible-project.webp'),
          link: {
            route: 'Plan',
            params: { planId: bibleProjectPlan.id, plan: bibleProjectPlan },
          },
          onHome: false,
        }
      : null,
  ]
  return cards.filter((card): card is ExploreCardData => card !== null)
}

/** One entry: a flat illustration (docs/design/illustrations.md) and the title under it. */
export const ExploreCard = ({
  card,
  artHeight,
  width,
}: {
  card: ExploreCardData
  artHeight: number
  width?: number
}) => (
  <Link
    {...card.link}
    accessibilityLabel={card.title}
    accessibilityHint={card.hint}
    className="rounded-[16px] bg-surface overflow-hidden"
    style={width ? { width } : undefined}
  >
    {card.image ? (
      <Image
        source={card.image}
        contentFit="cover"
        contentPosition={ART_POSITION}
        accessible={false}
        style={{ width: '100%', height: artHeight }}
      />
    ) : (
      <Box className="items-center justify-center bg-light-primary" style={{ height: artHeight }}>
        <FeatherIcon name="layers" size={32} color="primary" />
      </Box>
    )}
    <Box className="px-[12px] pt-[10px] pb-[12px]" style={{ minHeight: EXPLORE_TITLE_HEIGHT }}>
      <Text className="text-[15px] leading-[19px] font-bold" numberOfLines={2}>
        {card.title}
      </Text>
    </Box>
  </Link>
)
