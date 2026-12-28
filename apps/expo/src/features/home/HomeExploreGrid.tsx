import { Image, type ImageSource } from 'expo-image'
import { useTranslation } from 'react-i18next'
import Link, { type LinkProps } from '~common/Link'
import Box from '~common/ui/Box'
import Text from '~common/ui/Text'
import { useConfessionsOpen } from '~features/confessions/confessionsAccess'
import type { MainStackProps } from '~navigation/type'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import { HomeGrid, useHomeLayout } from './homeLayout'
import HomeRow from './HomeRow'

/** Width of a card in the row that scrolls on a phone. */
const PHONE_CARD_WIDTH = 168
/** Height of the illustration above the title. */
const ART_HEIGHT = 124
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
 * and the title under it. A phone scrolls them in one row; a wider home sets the three on one line.
 */
const HomeExploreGrid = () => {
  const { t } = useTranslation()
  const { wide } = useHomeLayout()
  const pushRoute = usePushRouteOnce()
  const confessionsOpen = useConfessionsOpen()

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
    // Closed to readers until its content is reviewed (ADR-0130).
    ...(confessionsOpen
      ? [
          {
            id: 'confessions',
            title: t('confessions.title'),
            hint: t('confessions.lead'),
            image: require('~assets/images/home/explore/confessions.webp'),
            link: { onPress: () => pushRoute({ pathname: '/confessions' }) },
          },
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
        style={{ width: '100%', height: ART_HEIGHT }}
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
    <HomeGrid columns={3}>{items}</HomeGrid>
  ) : (
    <HomeRow label={t('home.explore')}>{items}</HomeRow>
  )
}

export default HomeExploreGrid
