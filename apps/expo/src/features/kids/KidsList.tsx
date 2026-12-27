// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { FlashList } from '@shopify/flash-list'
import { useDeferredValue, useState, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, TextInput } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Transition from 'react-native-screen-transitions'

import Box from '~common/ui/Box'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'

import { matchesSearch, type KidsCatalog, type KidsSeries, type KidsStory } from './kidsCatalog'
import { KIDS_READER_PATH, KIDS_SERIES_PATH } from './kidsConfig'
import { usePageBarRoom } from '~common/PageBar/usePageBarRoom'
import { useKidsProgress } from './kidsProgress'
import KidsListScroll from './KidsListScroll'
import { AGE_COLORS, KIDS, KIDS_FONTS } from './kidsTheme'
import { seriesBoundary } from './kidsTransition'
import { KidsIcon, KidsText, StoryRow } from './KidsUi'

const FILTERS = ['all', 'unread', 'read', 'age4', 'age6', 'short', 'old', 'new'] as const
type Filter = (typeof FILTERS)[number]

const passes = (story: KidsStory, filter: Filter, isRead: (story: KidsStory) => boolean) => {
  switch (filter) {
    case 'unread':
      return !isRead(story)
    case 'read':
      return isRead(story)
    case 'age4':
      return story.age <= 4
    case 'age6':
      return story.age <= 6
    case 'short':
      return story.minutes < 3
    case 'old':
      return !story.series.newTestament
    case 'new':
      return story.series.newTestament
    default:
      return true
  }
}

/** The list at its widest, and from where its stories stand two by two. */
const LIST_MAX_WIDTH = 1040
const TWO_COLUMNS = 900
/** From this width every filter shows at once: a mouse has no finger to slide them with. */
const FILTERS_WRAP = 600

type Row = { type: 'series'; series: KidsSeries } | { type: 'story'; story: KidsStory }

/** Every story in the order of the Bible, to search and to narrow. */
const KidsList = ({
  catalog,
  pageWidth,
  initialSearch = '',
  inputRef,
}: {
  catalog: KidsCatalog
  pageWidth: number
  initialSearch?: string
  inputRef?: Ref<TextInput>
}) => {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const header = usePageBarRoom()
  const push = usePushRouteOnce()
  const { isRead } = useKidsProgress()
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState(initialSearch)
  const query = useDeferredValue(search.trim())
  // The list scrolls over the whole page, and keeps its rows in the middle.
  const columns = pageWidth >= TWO_COLUMNS ? 2 : 1
  const side = Math.max(0, (pageWidth - (columns > 1 ? LIST_MAX_WIDTH : 720)) / 2)
  const wraps = pageWidth >= FILTERS_WRAP

  const stories = catalog.stories.filter(
    story => passes(story, filter, isRead) && (!query || matchesSearch(story, query))
  )
  const rows: Row[] = []
  stories.forEach((story, index) => {
    if (story.series !== stories[index - 1]?.series)
      rows.push({ type: 'series', series: story.series })
    rows.push({ type: 'story', story })
  })

  const filters = FILTERS.map(name => {
    const selected = name === filter
    const age = name === 'age4' ? 4 : name === 'age6' ? 6 : undefined
    const tint = age && AGE_COLORS[age]
    return (
      <Pressable
        key={name}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        onPress={() => setFilter(name)}
        className="h-[42px] rounded-[21px] px-[16px] justify-center"
        style={{
          backgroundColor: selected ? KIDS.blue : tint ? tint.background : KIDS.cream,
        }}
      >
        <KidsText
          face="title"
          size={15}
          color={selected ? KIDS.white : tint ? tint.color : KIDS.ink}
        >
          {age ? t('kids.fromAge', { age }) : t(`kids.filter.${name}`)}
        </KidsText>
      </Pressable>
    )
  })

  return (
    <FlashList
      key={columns}
      data={rows}
      numColumns={columns}
      overrideItemLayout={(layout, row) => {
        layout.span = row.type === 'series' ? columns : 1
      }}
      renderScrollComponent={KidsListScroll}
      style={{ flex: 1, backgroundColor: KIDS.paper }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        paddingTop: header.bottom + 8,
        paddingBottom: insets.bottom + 40,
        paddingLeft: Math.max(side, header.left),
        paddingRight: Math.max(side, header.right),
      }}
      getItemType={row => row.type}
      keyExtractor={row => (row.type === 'series' ? `series-${row.series.key}` : row.story.id)}
      renderItem={({ item }) =>
        item.type === 'series' ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => push({ pathname: KIDS_SERIES_PATH, params: { key: item.series.key } })}
            className="px-[20px] pt-[28px] pb-[6px]"
          >
            <Transition.Boundary
              // The list hands its rows over: a view of its own keeps no size from another.
              key={item.series.key}
              id={seriesBoundary(item.series)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 16 }}
            >
              <Box className="flex-1">
                <KidsText face="heavy" size={24}>
                  {item.series.title}
                </KidsText>
                <KidsText size={15} color={KIDS.soft}>
                  {t('kids.stories', { count: item.series.stories.length })}
                </KidsText>
              </Box>
              <KidsIcon name="next" />
            </Transition.Boundary>
          </Pressable>
        ) : (
          <StoryRow
            story={item.story}
            read={isRead(item.story)}
            onPress={() => push({ pathname: KIDS_READER_PATH, params: { id: item.story.id } })}
          />
        )
      }
      ListHeaderComponent={
        <Box>
          <KidsText accessibilityRole="header" face="heavy" size={32} className="px-[20px]">
            {t('kids.allStories')}
          </KidsText>
          <Box
            dataSet={{ focusGroup: 'true' }}
            className="flex-row items-center mx-[20px] mt-[14px] mb-[12px] h-[50px] rounded-[25px] pl-[17px] pr-[10px] gap-[10px]"
            style={{ backgroundColor: KIDS.white, borderWidth: 2, borderColor: KIDS.line }}
          >
            <KidsIcon name="search" color={KIDS.soft} />
            <TextInput
              ref={inputRef}
              value={search}
              onChangeText={setSearch}
              placeholder={t('kids.searchPlaceholder')}
              placeholderTextColor={KIDS.soft}
              accessibilityLabel={t('kids.search')}
              returnKeyType="search"
              autoCorrect={false}
              style={{
                flex: 1,
                height: '100%',
                fontFamily: KIDS_FONTS.text,
                fontSize: 17,
                color: KIDS.ink,
              }}
            />
            {!!search && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('kids.clearSearch')}
                hitSlop={10}
                onPress={() => setSearch('')}
                className="p-[6px]"
              >
                <KidsIcon name="close" size={18} color={KIDS.soft} />
              </Pressable>
            )}
          </Box>
          {wraps ? (
            <Box className="flex-row flex-wrap gap-[10px] px-[20px]">{filters}</Box>
          ) : (
            // At its start, a finger across closes the section, as elsewhere.
            <Transition.ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 10, paddingHorizontal: 20 }}
            >
              {filters}
            </Transition.ScrollView>
          )}
          <KidsText color={KIDS.soft} className="px-[20px] pt-[16px]">
            {stories.length ? t('kids.stories', { count: stories.length }) : t('kids.nothingFound')}
          </KidsText>
        </Box>
      }
    />
  )
}

export default KidsList
