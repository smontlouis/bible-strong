import { helpImageUrl, type HelpCard, type HelpLanguage } from '@bible-strong/help-guide'
import { Image } from 'expo-image'
import { useTranslation } from 'react-i18next'
import HorizontalControlScrollView from '~common/HorizontalControlScrollView'
import Box from '~common/ui/Box'
import Text from '~common/ui/Text'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import { PlayMark } from './HelpMedia'
import PressableScale from './PressableScale'

const TILE_WIDTH = 128

/** The films of the guide, side by side, each opening its card. */
const HelpFilmRow = ({ cards, language }: { cards: HelpCard[]; language: HelpLanguage }) => {
  const { t } = useTranslation()
  const pushRoute = usePushRouteOnce()
  return (
    <HorizontalControlScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={t('helpGuide.films')}
      contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}
    >
      {cards.map(card => (
        <PressableScale
          key={card.id}
          onPress={() => pushRoute({ pathname: '/guide-card', params: { id: card.id } })}
          accessibilityLabel={card.title}
          style={{ width: TILE_WIDTH }}
        >
          <Box
            className="overflow-hidden border-continuous border border-border rounded-[16px] bg-light-primary items-center justify-end pb-[18px]"
            style={{ width: TILE_WIDTH, aspectRatio: 9 / 16 }}
          >
            <Image
              source={helpImageUrl(card, language)}
              contentFit="cover"
              transition={220}
              accessible={false}
              style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
            />
            <PlayMark size={40} />
          </Box>
          <Text className="text-[13px] leading-[17px] font-semibold mt-[8px]" numberOfLines={2}>
            {card.title}
          </Text>
        </PressableScale>
      ))}
    </HorizontalControlScrollView>
  )
}

export default HelpFilmRow
