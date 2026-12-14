import { useRouter } from 'expo-router'
import { useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, useWindowDimensions } from 'react-native'
import { useSelector } from 'react-redux'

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

import { BibleSummary, bibleProgress, useBibleMapColors } from './BibleMapTab'
import { HexBadge } from './HexBadge'
import type { Journey } from './journey'
import { journeyTabPath, type JourneyTab } from './journeyRoutes'
import { familyRank, type StepFamily } from './steps'
import { StreakSummary } from './StreakTab'

/** The home's column, as wide as a phone on a larger screen, and its margins. */
const CONTENT_MAX = 600
const PADDING = 20
const TILE_PADDING = 16
const GAP = 12

/**
 * One tile of the home: its name and a chevron over a summary of its page, the whole tile a button
 * that opens the page over the home.
 */
const Tile = ({
  tab,
  label,
  children,
  style,
}: {
  tab: JourneyTab
  label: string
  children: ReactNode
  style?: object
}) => {
  const { t } = useTranslation()
  const router = useRouter()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => router.push(journeyTabPath(tab) as never)}
      style={({ pressed }) => [{ opacity: pressed ? 0.75 : 1 }, style]}
    >
      <Card className="flex-1 gap-[14px]" style={{ padding: TILE_PADDING }}>
        <HStack className="items-center justify-between">
          <Text className="text-[16px] font-semibold">{t(`journey.tabs.${tab}`)}</Text>
          <FeatherIcon name="chevron-right" size={18} color="grey" />
        </HStack>
        {children}
      </Card>
    </Pressable>
  )
}

/**
 * The badges last reached, newest first, one per badge at its present rank; before any, the first
 * badges still locked, each showing how near its first level is.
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
  return useMemo(() => {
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
  }, [catalog, portraits, collected, language])
}

/**
 * The home of « Mon parcours »: the lamp and its week across the top, the chapters read under it,
 * then the last badges and the last cards side by side. Each tile opens its page.
 */
const JourneyHome = ({ journey }: { journey: Journey }) => {
  const { t, i18n } = useTranslation()
  const window = useWindowDimensions()
  const colors = useBibleMapColors()
  const [measured, setMeasured] = useState<number>()
  const width = measured ?? Math.min(window.width, CONTENT_MAX) - 2 * PADDING
  const half = (width - GAP) / 2
  const progress = useMemo(() => bibleProgress(journey.chapters), [journey.chapters])
  const badges = latestBadges(journey.families, 4)
  const levels = journey.families.reduce((sum, family) => sum + family.reached.length, 0)
  const cards = useLatestCards()
  const badgeSize = Math.floor((half - 2 * TILE_PADDING - 8) / 2)

  return (
    <VStack
      className="gap-[12px]"
      onLayout={event => {
        const next = Math.round(event.nativeEvent.layout.width)
        if (next !== measured) setMeasured(next)
      }}
    >
      <Tile tab="streak" label={t('journey.tabs.streak')}>
        <VStack className="gap-[16px]">
          <StreakSummary journey={journey} lampSize={72} />
        </VStack>
      </Tile>

      <Tile tab="bible" label={t('journey.tabs.bible')}>
        <Box>
          <BibleSummary
            read={progress.read}
            shares={progress.shares}
            finished={progress.finished}
            width={width - 2 * TILE_PADDING}
            colors={colors}
          />
        </Box>
      </Tile>

      <HStack style={{ gap: GAP }}>
        <Tile tab="steps" label={t('journey.tabs.steps')} style={{ width: half }}>
          <VStack className="gap-[10px]">
            <HStack className="flex-wrap justify-between" style={{ rowGap: 6 }}>
              {badges.map(family => (
                <HexBadge
                  key={family.id}
                  family={family.id}
                  rank={familyRank(family)}
                  size={badgeSize}
                />
              ))}
            </HStack>
            <Text className="text-[13px] text-grey">
              {t('journey.home.levels', { count: levels })}
            </Text>
          </VStack>
        </Tile>

        <Tile tab="cards" label={t('journey.tabs.cards')} style={{ width: half }}>
          <VStack className="flex-1 gap-[10px]">
            <Box className="items-center justify-center" style={{ minHeight: badgeSize * 2 }}>
              <CardFan cards={cards?.latest ?? []} cardWidth={Math.round(half / 3.2)} />
            </Box>
            <Text className="text-[13px] text-grey">
              {cards
                ? t('journey.home.cards', {
                    count: cards.found,
                    total: cards.total.toLocaleString(i18n.language),
                  })
                : ' '}
            </Text>
          </VStack>
        </Tile>
      </HStack>
    </VStack>
  )
}

export default JourneyHome
