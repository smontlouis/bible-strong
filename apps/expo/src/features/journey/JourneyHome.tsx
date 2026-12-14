import { useRouter } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, useWindowDimensions } from 'react-native'
import { useSelector } from 'react-redux'
import Svg, { Circle } from 'react-native-svg'

import Box, { HStack, VStack } from '~common/ui/Box'
import Card from '~common/ui/Card'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { getEntityCardView, type CardLanguage } from '~features/entity-cards/cardCatalog'
import { getCardAlbum, getFanCards } from '~features/entity-cards/cardCollection'
import { CardFan } from '~features/entity-cards/CardFan'
import { useCardCatalog } from '~features/lexique/entityCardManifest'
import { useEntityPortraitCatalog } from '~features/lexique/entityPortraitManifest'
import type { RootState } from '~redux/modules/reducer'
import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'

import { HexBadge } from './HexBadge'
import type { Journey } from './journey'
import { journeyTabPath, type JourneyTab } from './journeyRoutes'
import LampSprite from './LampSprite'
import { BIBLE_CHAPTERS, familyRank, type StepFamily } from './steps'

/** The home's column, as wide as a phone on a larger screen, and its margins. */
const CONTENT_MAX = 600
const PADDING = 20
const TILE_PADDING = 14
const GAP = 12

/**
 * One square tile of the home: the page's name and a chevron, one picture, and under it at most one
 * figure. The whole tile opens the page over the home.
 */
const Tile = ({
  tab,
  size,
  accessibilityLabel,
  picture,
  figure,
}: {
  tab: JourneyTab
  size: number
  accessibilityLabel: string
  picture: ReactNode
  figure?: ReactNode
}) => {
  const { t } = useTranslation()
  const router = useRouter()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => router.push(journeyTabPath(tab) as never)}
      style={({ pressed }) => ({ width: size, height: size, opacity: pressed ? 0.75 : 1 })}
    >
      <Card className="flex-1" style={{ padding: TILE_PADDING }}>
        <HStack className="items-center justify-between">
          <Text className="text-[15px] font-semibold">{t(`journey.tabs.${tab}`)}</Text>
          <FeatherIcon name="chevron-right" size={16} color="grey" />
        </HStack>
        <Box className="flex-1 items-center justify-center">{picture}</Box>
        {figure}
      </Card>
    </Pressable>
  )
}

/** A big figure and the word that says what it counts, on one line. */
const Figure = ({ value, word }: { value: string; word?: string }) => (
  <HStack className="items-baseline gap-[5px]">
    <Text
      className="text-[24px] leading-[28px] font-bold"
      style={{ fontVariant: ['tabular-nums'] }}
    >
      {value}
    </Text>
    {!!word && <Text className="text-[14px] text-grey">{word}</Text>}
  </HStack>
)

/** A ring filled to the share of the Bible read, the share written inside. */
const Ring = ({ share, size }: { share: number; size: number }) => {
  const theme = useTheme()
  const { i18n } = useTranslation()
  const stroke = Math.round(size / 9)
  const radius = (size - stroke) / 2
  const length = 2 * Math.PI * radius
  return (
    <Box style={{ width: size, height: size }} className="items-center justify-center">
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colorWithOpacity(theme.colors.default, 0.08) ?? theme.colors.border}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={theme.colors.primary}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${length * share} ${length}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          fill="none"
        />
      </Svg>
      <Text
        className="text-[15px] font-bold text-primary"
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {`${Math.floor(share * 100).toLocaleString(i18n.language)} %`}
      </Text>
    </Box>
  )
}

/**
 * The badges last reached, newest first, one per badge at its present rank; before any, the first
 * badges still locked.
 */
const latestBadges = (families: StepFamily[], count: number) => {
  const reached = families
    .filter(family => family.reached.length)
    .sort((left, right) => (right.reached[0].date < left.reached[0].date ? -1 : 1))
  const locked = families.filter(family => !family.reached.length)
  return [...reached, ...locked].slice(0, count)
}

/** The last cards found, in the fan of the album, and how many the reader holds. */
const useLatestCards = () => {
  const { i18n } = useTranslation()
  const language: CardLanguage = i18n.language.startsWith('fr') ? 'fr' : 'en'
  const catalog = useCardCatalog()
  const portraits = useEntityPortraitCatalog()
  const collected = useSelector((state: RootState) => state.cards.collected)
  if (!catalog || !portraits) return undefined
  const album = getCardAlbum(catalog, collected, language)
  const latest = getFanCards(catalog, collected).flatMap(card => {
    const view = getEntityCardView(card, catalog, portraits, language, {
      portrait: 'w256',
      backdrop: 'w384',
    })
    return view ? [view] : []
  })
  return { latest, found: album.found, total: album.total }
}

/**
 * The home of « Mon parcours »: four square tiles, a summary of each page that makes the reader
 * want to open it, the detail in the page. Série says, in two words, when today asks something.
 */
const JourneyHome = ({ journey }: { journey: Journey }) => {
  const { t, i18n } = useTranslation()
  const theme = useTheme()
  const window = useWindowDimensions()
  const [measured, setMeasured] = useState<number>()
  const width = measured ?? Math.min(window.width, CONTENT_MAX) - 2 * PADDING
  const tile = Math.floor((width - GAP) / 2)
  const picture = tile - 2 * TILE_PADDING - 58
  const { streak } = journey
  const rim = colorWithOpacity(theme.colors.default, 0.12) ?? theme.colors.border
  const read = Object.keys(journey.chapters).length
  const badges = latestBadges(journey.families, 4)
  const cards = useLatestCards()
  // Two words under the days, only when today asks something: a day to catch up comes first.
  const todo = streak.catchUp.length
    ? t('journey.home.catchUp')
    : streak.status === 'waiting'
      ? t('journey.home.readToday')
      : undefined
  const days =
    streak.status === 'out'
      ? t('journey.home.out')
      : t('journey.streak.days', { count: streak.current })
  const badgeSize = Math.floor((picture - 4) / 2) + 6

  return (
    <VStack
      style={{ gap: GAP }}
      onLayout={event => {
        const next = Math.round(event.nativeEvent.layout.width)
        if (next !== measured) setMeasured(next)
      }}
    >
      <HStack style={{ gap: GAP }}>
        <Tile
          tab="streak"
          size={tile}
          accessibilityLabel={[t('journey.tabs.streak'), days, todo].filter(Boolean).join(', ')}
          picture={<LampSprite status={streak.status} size={picture} rim={rim} />}
          figure={
            <VStack>
              <Figure value={days} />
              {todo ? (
                <Text
                  className="text-[13px] font-semibold"
                  style={{
                    color: streak.catchUp.length ? theme.colors.quart : theme.colors.primary,
                  }}
                >
                  {todo}
                </Text>
              ) : null}
            </VStack>
          }
        />
        <Tile
          tab="bible"
          size={tile}
          accessibilityLabel={`${t('journey.tabs.bible')}, ${t('journey.home.chapters', {
            count: read,
            total: BIBLE_CHAPTERS.toLocaleString(i18n.language),
          })}`}
          picture={<Ring share={Math.min(1, read / BIBLE_CHAPTERS)} size={picture} />}
          figure={
            <Figure
              value={read.toLocaleString(i18n.language)}
              word={t('journey.home.ofTotal', {
                total: BIBLE_CHAPTERS.toLocaleString(i18n.language),
              })}
            />
          }
        />
      </HStack>
      <HStack style={{ gap: GAP }}>
        <Tile
          tab="steps"
          size={tile}
          accessibilityLabel={t('journey.tabs.steps')}
          picture={
            <HStack className="flex-wrap justify-center" style={{ width: picture + 16, gap: 2 }}>
              {badges.map(family => (
                <HexBadge
                  key={family.id}
                  family={family.id}
                  rank={familyRank(family)}
                  size={badgeSize}
                />
              ))}
            </HStack>
          }
        />
        <Tile
          tab="cards"
          size={tile}
          accessibilityLabel={
            cards
              ? `${t('journey.tabs.cards')}, ${cards.found} / ${cards.total}`
              : t('journey.tabs.cards')
          }
          picture={<CardFan cards={cards?.latest ?? []} cardWidth={Math.round(picture / 2.3)} />}
          figure={
            cards ? (
              <Figure
                value={cards.found.toLocaleString(i18n.language)}
                word={t('journey.home.ofTotal', {
                  total: cards.total.toLocaleString(i18n.language),
                })}
              />
            ) : undefined
          }
        />
      </HStack>
    </VStack>
  )
}

export default JourneyHome
