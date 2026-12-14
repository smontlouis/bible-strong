import { useTranslation } from 'react-i18next'
import Header from '~common/Header'
import Container from '~common/ui/Container'
import ScrollView from '~common/ui/ScrollView'
import { ExploreCard, useExploreCards } from './exploreCards'
import { HOME_MAX_WIDTH, HomeGrid, HomeLayout } from './homeLayout'

const CARD_ART_HEIGHT = 124

/**
 * Every editorial entry of the app (« Tout voir » of the home's « Explorer »), two by two. A hub
 * page: the canvas, cards in the house style. A new entry is added here first.
 */
export default function ExploreScreen() {
  const { t } = useTranslation()
  const cards = useExploreCards()
  return (
    <Container className="bg-canvas">
      <Header hasBackButton title={t('home.explore')} />
      <ScrollView backgroundColor="canvas" contentContainerStyle={{ maxWidth: HOME_MAX_WIDTH }}>
        <HomeLayout>
          <HomeGrid columns={2} style={{ paddingTop: 16 }}>
            {cards.map(card => (
              <ExploreCard key={card.id} card={card} artHeight={CARD_ART_HEIGHT} />
            ))}
          </HomeGrid>
        </HomeLayout>
      </ScrollView>
    </Container>
  )
}
