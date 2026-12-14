import { useTranslation } from 'react-i18next'
import HorizontalControlScrollView from '~common/HorizontalControlScrollView'
import Link from '~common/Link'
import Box from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import { EXPLORE_PATH, EXPLORE_TITLE_HEIGHT, ExploreCard, useExploreCards } from './exploreCards'
import HomeSectionTitle from './HomeSectionTitle'
import { HOME_GUTTER, HomeGrid, useHomeLayout } from './homeLayout'

/** Width of a card in the row that scrolls on a phone. */
const PHONE_CARD_WIDTH = 168
/** Height of the illustration above the title: a phone card, and a card of a wider home. */
const PHONE_ART_HEIGHT = 124
const WIDE_ART_HEIGHT = 150

/** The last tile of the phone row: the way to every entry, as in « Avec Strobi ». */
const SeeAllTile = ({ onPress }: { onPress: () => void }) => {
  const { t } = useTranslation()
  return (
    <Link
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('home.exploreSeeAll')}
      accessibilityHint={t('home.exploreSeeAllHint')}
      className="rounded-[16px] bg-surface items-center justify-center gap-[10px]"
      style={{ width: PHONE_CARD_WIDTH * 0.75, height: PHONE_ART_HEIGHT + EXPLORE_TITLE_HEIGHT }}
    >
      <Box className="w-[44px] h-[44px] rounded-full bg-light-grey items-center justify-center">
        <FeatherIcon name="chevron-right" size={22} color="primary" />
      </Box>
      <Text className="text-link text-[15px] font-bold">{t('home.exploreSeeAll')}</Text>
    </Link>
  )
}

/**
 * « Explorer » on the home: a selection of the editorial entries, then « Tout voir » to the
 * Explorer page that holds them all. A phone scrolls them in one row; a wider home lays them out
 * two by two, and the title's « Tout voir » leads to the others.
 */
const HomeExploreGrid = () => {
  const { t } = useTranslation()
  const { wide } = useHomeLayout()
  const pushRoute = usePushRouteOnce()
  const cards = useExploreCards().filter(card => card.onHome)
  const seeAll = () => pushRoute({ pathname: EXPLORE_PATH })

  return (
    <>
      <HomeSectionTitle
        title={t('home.explore')}
        action={
          <Link
            onPress={seeAll}
            accessibilityRole="button"
            accessibilityLabel={`${t('home.exploreSeeAll')} · ${t('home.explore')}`}
            className="py-[12px]"
          >
            <Text className="text-link text-[13px] font-bold">{t('home.exploreSeeAll')}</Text>
          </Link>
        }
      />
      {wide ? (
        <HomeGrid columns={2}>
          {cards.map(card => (
            <ExploreCard key={card.id} card={card} artHeight={WIDE_ART_HEIGHT} />
          ))}
        </HomeGrid>
      ) : (
        <HorizontalControlScrollView
          horizontal
          accessibilityLabel={t('home.explore')}
          showsHorizontalScrollIndicator={false}
          style={{ overflow: 'visible' }}
          contentContainerStyle={{ paddingHorizontal: HOME_GUTTER, gap: 12 }}
        >
          {cards.map(card => (
            <ExploreCard
              key={card.id}
              card={card}
              artHeight={PHONE_ART_HEIGHT}
              width={PHONE_CARD_WIDTH}
            />
          ))}
          <SeeAllTile onPress={seeAll} />
        </HorizontalControlScrollView>
      )}
    </>
  )
}

export default HomeExploreGrid
