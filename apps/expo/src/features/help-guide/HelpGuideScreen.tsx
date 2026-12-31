import { searchHelpGuide, type HelpFamily } from '@bible-strong/help-guide'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Platform, useWindowDimensions } from 'react-native'
import Animated from 'react-native-reanimated'
import SearchInput from '~common/SearchInput'
import Box from '~common/ui/Box'
import Button from '~common/ui/Button'
import { FeatherIcon } from '~common/ui/Icon'
import IconTile from '~common/ui/IconTile'
import ListSection, { ListRow, ListSectionTitle } from '~common/ui/ListSection'
import { fadeIn } from '~common/ui/motion'
import Text from '~common/ui/Text'
import { useWidePage } from '~common/ui/useWidePage'
import { openAssistant } from '~features/study-assistant/returnToAssistant'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import HelpCardRow from './HelpCardRow'
import HelpFilmRow from './HelpFilmRow'
import HelpPage from './HelpPage'
import { HELP_FAMILY_STYLE, orderFilms } from './helpGuideApp'
import PressableScale from './PressableScale'
import { useHelpGuide } from './useHelpGuide'

const MAX_WIDTH = 830
const GRID_GAP = 10
const MAX_RESULTS = 12
/** From this width the families stand three by three. */
const THREE_COLUMNS_WIDTH = 640

const FamilyTile = ({ family }: { family: HelpFamily }) => {
  const { t } = useTranslation()
  const pushRoute = usePushRouteOnce()
  const { icon, tint } = HELP_FAMILY_STYLE[family.id]
  return (
    <PressableScale
      onPress={() => pushRoute({ pathname: '/guide-family', params: { id: family.id } })}
      accessibilityLabel={family.title}
      accessibilityHint={family.summary}
      style={{ flex: 1 }}
    >
      <Box className="flex-1 border-continuous rounded-[16px] bg-surface p-[14px] gap-[10px]">
        <IconTile tint={tint} size={34} className="rounded-[10px]">
          <FeatherIcon name={icon} size={18} color={tint} />
        </IconTile>
        <Box className="gap-[2px]">
          <Text className="text-[15px] leading-[19px] font-semibold">{family.title}</Text>
          <Text className="text-[13px] text-grey">
            {t('helpGuide.cardCount', { count: family.cards.length })}
          </Text>
        </Box>
      </Box>
    </PressableScale>
  )
}

/** The guide's home: a question to ask, the films, and everything the app does by family. */
const HelpGuideScreen = () => {
  const { t } = useTranslation()
  const guide = useHelpGuide()
  const page = useWidePage()
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [width, setWidth] = useState(useWindowDimensions().width)
  const searching = query.trim().length > 1
  const results = guide && searching ? searchHelpGuide(guide, query).slice(0, MAX_RESULTS) : []

  const columns = width >= THREE_COLUMNS_WIDTH ? 3 : 2
  const families = guide?.families ?? []
  const rows = families.flatMap((_, index) =>
    index % columns ? [] : [families.slice(index, index + columns)]
  )

  return (
    <HelpPage title={t('helpGuide.title')} page={page} maxWidth={MAX_WIDTH}>
      <Box className="px-[20px]" onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
        <Text accessibilityRole="header" className="text-[24px] leading-[30px] font-bold">
          {t('helpGuide.heading')}
        </Text>
        <Text className="text-[15px] leading-[21px] text-grey mt-[4px] mb-[16px]">
          {t('helpGuide.lead')}
        </Text>
        <SearchInput
          value={query}
          onChangeText={setQuery}
          onDelete={() => setQuery('')}
          placeholder={t('helpGuide.search')}
          returnKeyType="search"
        />
      </Box>

      {guide && searching ? (
        <Animated.View key="results" entering={fadeIn} style={{ marginTop: 16 }}>
          {results.length ? (
            <ListSection
              title={t('helpGuide.results', { count: results.length })}
              separatorInset={56}
            >
              {results.map(card => (
                <HelpCardRow key={card.id} card={card} icon />
              ))}
            </ListSection>
          ) : (
            <Box className="items-center gap-[16px] px-[32px] py-[32px]">
              <Text className="text-[15px] leading-[21px] text-grey text-center">
                {t('helpGuide.noResult')}
              </Text>
              <Button reverse onPress={() => openAssistant(router)}>
                {t('helpGuide.askStrobi')}
              </Button>
            </Box>
          )}
        </Animated.View>
      ) : null}

      {guide && !searching ? (
        <Animated.View key="families" entering={fadeIn}>
          <ListSectionTitle className="mt-[18px] ml-[24px]">
            {t('helpGuide.films')}
          </ListSectionTitle>
          <HelpFilmRow
            cards={orderFilms(guide.families.flatMap(family => family.cards))}
            language={guide.language}
          />
          <ListSectionTitle className="mt-[24px] ml-[24px]">
            {t('helpGuide.families')}
          </ListSectionTitle>
          <Box className="px-[20px] mb-[24px]" style={{ gap: GRID_GAP }}>
            {rows.map(row => (
              <Box key={row[0].id} className="flex-row" style={{ gap: GRID_GAP }}>
                {row.map(family => (
                  <FamilyTile key={family.id} family={family} />
                ))}
                {/* The last row keeps the width of the tiles above it. */}
                {Array.from({ length: columns - row.length }, (_, index) => (
                  <Box key={index} className="flex-1" />
                ))}
              </Box>
            ))}
          </Box>
          <ListSection title={t('helpGuide.more')}>
            <ListRow
              route="FAQ"
              icon={<FeatherIcon name="help-circle" size={18} color="quint" />}
              iconTint="quint"
              label={t('Foire aux questions')}
            />
            {Platform.OS !== 'web' && (
              <ListRow
                route="FeatureGuides"
                icon={<FeatherIcon name="rotate-ccw" size={18} color="quint" />}
                iconTint="quint"
                label={t('featureGuides.title')}
              />
            )}
          </ListSection>
        </Animated.View>
      ) : null}
    </HelpPage>
  )
}

export default HelpGuideScreen
