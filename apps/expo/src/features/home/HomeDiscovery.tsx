import { useFonts } from 'expo-font'
import { useTranslation } from 'react-i18next'
import HorizontalControlScrollView from '~common/HorizontalControlScrollView'
import ResourceIcon from '~common/icons/ResourceIcon'
import Card from '~common/ui/Card'
import EntityDiscovery from './EntityDiscovery'
import NaveOfTheDay from './NaveOfTheDay'
import { DiscoveryCardContext } from './ResourceDiscoveryEntry'
import StrongOfTheDay from './StrongOfTheDay'
import TimelineEventDiscovery from './TimelineEventDiscovery'
import VideoDiscovery from './VideoDiscovery'
import WordOfTheDay from './WordOfTheDay'
import { HomeGrid, useHomeLayout } from './homeLayout'
import { WidgetLoadingHeightContext, WidgetWidthContext } from './widget'

/** Height of the content of a compact card: the card's 76 points less its padding. */
const COMPACT_CONTENT_HEIGHT = 52

/**
 * « Au hasard » on the home: a character, a place, an event of the timeline and a BibleProject
 * video, each with its picture, between Greek, Hebrew, Nave and dictionary entries. They are drawn
 * at random, not per day, so each card carries its own shuffle button. A phone scrolls tall cards,
 * pictures and words in turn; a wider home lays them out two by two as low cards, the pictures in
 * the first column and the words in the second.
 */
const HomeDiscovery = () => {
  useFonts({ 'Literata Book': require('~assets/fonts/LiterataBook-Regular.otf') })
  const { t } = useTranslation()
  const { wide } = useHomeLayout()
  const iconSize = wide ? 26 : 20
  // Entries with a picture show it in place of the icon.
  const cards = [
    { id: 'person', entry: <EntityDiscovery category="person" /> },
    {
      id: 'greek',
      icon: <ResourceIcon kind="strong" size={iconSize} />,
      entry: <StrongOfTheDay type="grec" />,
    },
    { id: 'event', entry: <TimelineEventDiscovery /> },
    {
      id: 'hebrew',
      icon: <ResourceIcon kind="strong" size={iconSize} />,
      entry: <StrongOfTheDay type="hebreu" />,
    },
    { id: 'place', entry: <EntityDiscovery category="place" /> },
    { id: 'nave', icon: <ResourceIcon kind="nave" size={iconSize} />, entry: <NaveOfTheDay /> },
    { id: 'video', entry: <VideoDiscovery /> },
    {
      id: 'dictionary',
      icon: <ResourceIcon kind="dictionary" size={iconSize} />,
      entry: <WordOfTheDay />,
    },
  ]

  const items = cards.map(card => (
    <DiscoveryCardContext.Provider key={card.id} value={{ icon: card.icon, compact: wide }}>
      <Card
        className={
          wide
            ? 'w-full min-h-[76px] py-[12px] pl-[14px] pr-[12px]'
            : 'w-[220px] h-[148px] p-[14px]'
        }
      >
        {card.entry}
      </Card>
    </DiscoveryCardContext.Provider>
  ))

  return (
    <WidgetWidthContext.Provider value="100%">
      <WidgetLoadingHeightContext.Provider value={wide ? COMPACT_CONTENT_HEIGHT : undefined}>
        {wide ? (
          <HomeGrid columns={2}>{items}</HomeGrid>
        ) : (
          <HorizontalControlScrollView
            horizontal
            accessibilityLabel={t('home.discovery.subtitle')}
            showsHorizontalScrollIndicator={false}
            style={{ overflow: 'visible' }}
            contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}
          >
            {items}
          </HorizontalControlScrollView>
        )}
      </WidgetLoadingHeightContext.Provider>
    </WidgetWidthContext.Provider>
  )
}

export default HomeDiscovery
