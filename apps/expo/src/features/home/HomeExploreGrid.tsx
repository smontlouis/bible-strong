import { useTranslation } from 'react-i18next'
import Link from '~common/Link'
import Text from '~common/ui/Text'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import { EXPLORE_PATH, ExploreCard, useExploreCards } from './exploreCards'
import HomeSectionTitle from './HomeSectionTitle'
import HomeSeeAllTile from './HomeSeeAllTile'
import { HomeGrid, useHomeLayout } from './homeLayout'
import HomeRow from './HomeRow'

/** Widths of a phone's row: a card, and the narrower way to the page. */
const PHONE_CARD_WIDTH = 168
const WAY_WIDTH = 126
/** On a wider home the cards stand in one line; « Tout voir » leads to the others. */
const WIDE_COLUMNS = 3

/**
 * « Explorer » on the home, its title included: a selection of the editorial entries, then
 * « Tout voir » to the page that holds them all, as in « Avec Strobi ». A phone scrolls them in one
 * row; a wider home sets three on one line, and the title's « Tout voir » leads to the others.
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
            accessibilityLabel={`${t('history.seeAll')} · ${t('home.explore')}`}
            className="py-[12px]"
          >
            <Text className="text-link text-[13px] font-bold">{t('history.seeAll')}</Text>
          </Link>
        }
      />
      {wide ? (
        <HomeGrid columns={WIDE_COLUMNS}>
          {cards.slice(0, WIDE_COLUMNS).map(card => (
            <ExploreCard key={card.id} card={card} />
          ))}
        </HomeGrid>
      ) : (
        <HomeRow label={t('home.explore')}>
          {cards.map(card => (
            <ExploreCard key={card.id} card={card} width={PHONE_CARD_WIDTH} />
          ))}
          <HomeSeeAllTile hint={t('home.explore')} width={WAY_WIDTH} onPress={seeAll} />
        </HomeRow>
      )}
    </>
  )
}

export default HomeExploreGrid
