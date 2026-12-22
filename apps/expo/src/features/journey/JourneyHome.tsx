import { useRouter } from 'expo-router'
import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet } from 'react-native'
import Svg, { Circle } from 'react-native-svg'

import Box, { HStack, VStack } from '~common/ui/Box'
import Card from '~common/ui/Card'
import { ListSeparator } from '~common/ui/ListSection'
import Text from '~common/ui/Text'
import { getEntityCardView, type CardLanguage } from '~features/entity-cards/cardCatalog'
import { getCardAlbum, getFanCards } from '~features/entity-cards/cardCollection'
import { CardFan } from '~features/entity-cards/CardFan'
import { useCardCollectionEnabled } from '~features/entity-cards/useCardCollectionEnabled'
import { useCardCatalog } from '~features/lexique/entityCardManifest'
import { useEntityPortraitCatalog } from '~features/lexique/entityPortraitManifest'
import { colorWithOpacity } from '~themes/colorValues'
import { isDarkTheme } from '~themes/bibleBookColors'
import { useTheme } from '~themes/ThemeProvider'

import { HexBadge } from './HexBadge'
import type { Journey } from './journey'
import { journeyTabPath, type JourneyTab } from './journeyRoutes'
import LampSprite from './LampSprite'
import { BIBLE_CHAPTERS, familyRank, type StepFamily } from './steps'
import { useJourneyCollectedCards } from './useJourney'

const CELL_PADDING = 14
/** The height of a cell's picture, the same in the four so their figures line up. */
const PICTURE = 40
/** The gap between the three badges of their quarter. */
const BADGE_GAP = 4
/**
 * The widest a badge gets, 60 pt tall: it stays inside its quarter (68 pt) where the card is wide,
 * on a tablet or an open iPhone Duo.
 */
const BADGE_MAX_WIDTH = 48

/**
 * One quarter of the home's card, on one line: a small picture on the left, its figure on the
 * right. The whole quarter opens its page over the home.
 */
const Cell = ({
  tab,
  accessibilityLabel,
  picture,
  children,
}: {
  tab: JourneyTab
  accessibilityLabel: string
  picture?: ReactNode
  children: ReactNode
}) => {
  const router = useRouter()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => router.push(journeyTabPath(tab) as never)}
      style={({ pressed }) => ({
        flex: 1,
        justifyContent: 'center',
        padding: CELL_PADDING,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <HStack className="items-center gap-[10px]">
        {picture ? (
          <Box style={{ height: PICTURE }} className="justify-center">
            {picture}
          </Box>
        ) : null}
        <Box className="flex-1 min-w-0">{children}</Box>
      </HStack>
    </Pressable>
  )
}

/** The hairline between two cells of a row. */
const ColumnSeparator = () => (
  <Box className="bg-separator" style={{ width: StyleSheet.hairlineWidth }} />
)

/** A figure and, under it or beside it, the word that says what it counts. */
const Figure = ({
  value,
  word,
  inline,
  small,
}: {
  value: string
  word?: string
  inline?: boolean
  /** A word in place of a number (« À rallumer »), a size below the figures. */
  small?: boolean
}) => {
  const figure = (
    <Text
      className={
        small ? 'text-[18px] leading-[24px] font-bold' : 'text-[20px] leading-[24px] font-bold'
      }
      style={{ fontVariant: ['tabular-nums'] }}
    >
      {value}
    </Text>
  )
  if (inline)
    return (
      <Text numberOfLines={1}>
        {figure}
        {word ? <Text className="text-[14px] text-grey">{` ${word}`}</Text> : null}
      </Text>
    )
  return (
    <VStack>
      {figure}
      {!!word && (
        <Text className="text-[13px] text-grey" numberOfLines={1}>
          {word}
        </Text>
      )}
    </VStack>
  )
}

/**
 * The badges last reached, as wide as their quarter lets them, up to its height. Their row keeps the other cells'
 * picture height, the badges spilling over the padding, so the two rows of the card stay equal.
 */
const BadgeRow = ({ families }: { families: StepFamily[] }) => {
  const [width, setWidth] = useState(0)
  const share = Math.floor((width - BADGE_GAP * (families.length - 1)) / families.length)
  const size = width ? Math.min(share, BADGE_MAX_WIDTH) : 0
  return (
    <HStack
      className="items-center"
      style={{ gap: BADGE_GAP, height: PICTURE, overflow: 'visible' }}
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
    >
      {size > 0 &&
        families.map(family => (
          <HexBadge key={family.id} family={family.id} rank={familyRank(family)} size={size} />
        ))}
    </HStack>
  )
}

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
        className="font-bold text-primary"
        style={{ fontSize: Math.round(size / 4), fontVariant: ['tabular-nums'] }}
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
  const collected = useJourneyCollectedCards()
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
 * The home of « Mon parcours »: one card cut in four, a summary of each page that makes the reader
 * want to open it, the detail in the page. Série says, in two words, when today asks something.
 */
const JourneyHome = ({ journey }: { journey: Journey }) => {
  const { t, i18n } = useTranslation()
  const theme = useTheme()
  const { streak } = journey
  const rim = colorWithOpacity(theme.colors.default, 0.12) ?? theme.colors.border
  const read = Object.keys(journey.chapters).length
  const badges = journey.families.filter(family => family.reached.length).length
  const latest = latestBadges(journey.families, 3)
  const cards = useLatestCards()
  const cardsEnabled = useCardCollectionEnabled()
  // Two words under the days, only when today asks something: a day to catch up comes first.
  const todo = streak.catchUp.length
    ? t('journey.home.catchUp')
    : streak.status === 'waiting'
      ? t('journey.home.readToday')
      : undefined
  const out = streak.status === 'out'
  // An out lamp asks to be lit: « À rallumer » once there was a record, « À allumer » before.
  const outLabel = streak.record > 0 ? t('journey.home.out') : t('journey.home.unlit')
  const number = (value: number) => value.toLocaleString(i18n.language)
  const total = number(BIBLE_CHAPTERS)

  return (
    <Card>
      <HStack>
        <Cell
          tab="streak"
          accessibilityLabel={[
            t('journey.tabs.streak'),
            out ? outLabel : t('journey.streak.days', { count: streak.current }),
            todo,
          ]
            .filter(Boolean)
            .join(', ')}
          picture={
            <LampSprite
              status={streak.status}
              size={PICTURE}
              rim={rim}
              glow={isDarkTheme(theme)}
              dim={streak.catchUp.length > 0}
            />
          }
        >
          <Figure
            inline
            value={out ? outLabel : number(streak.current)}
            small={out}
            word={out ? undefined : t('journey.home.days', { count: streak.current })}
          />
          {todo ? (
            <Text
              numberOfLines={1}
              className="text-[13px] font-medium"
              style={{
                // A day to catch up is said softly: a washed red, not an alarm.
                color: streak.catchUp.length
                  ? (colorWithOpacity(theme.colors.quart, 0.6) ?? theme.colors.quart)
                  : theme.colors.primary,
              }}
            >
              {todo}
            </Text>
          ) : null}
        </Cell>
        <ColumnSeparator />
        <Cell
          tab="bible"
          accessibilityLabel={`${t('journey.tabs.bible')}, ${t('journey.home.chapters', {
            count: read,
            total,
          })}`}
          picture={<Ring share={Math.min(1, read / BIBLE_CHAPTERS)} size={PICTURE} />}
        >
          <Figure value={number(read)} word={t('journey.home.chaptersRead', { count: read })} />
        </Cell>
      </HStack>
      <ListSeparator inset={0} />
      <HStack>
        <Cell
          tab="steps"
          accessibilityLabel={`${t('journey.tabs.steps')}, ${t('journey.home.badges', {
            count: badges,
          })}`}
        >
          <BadgeRow families={latest} />
        </Cell>
        {/* Cards turned off in the settings: Badges takes the whole row. */}
        {cardsEnabled && <ColumnSeparator />}
        {cardsEnabled && (
          <Cell
            tab="cards"
            accessibilityLabel={
              cards
                ? `${t('journey.tabs.cards')}, ${cards.found} / ${cards.total}`
                : t('journey.tabs.cards')
            }
            picture={<CardFan cards={cards?.latest ?? []} cardWidth={20} />}
          >
            <Figure
              value={cards ? `${number(cards.found)} / ${number(cards.total)}` : '–'}
              word={t('journey.home.cardsWord')}
            />
          </Cell>
        )}
      </HStack>
    </Card>
  )
}

export default JourneyHome
