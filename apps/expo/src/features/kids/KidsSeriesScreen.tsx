// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useLocalSearchParams, usePathname, useRouter } from 'expo-router'
import { Fragment, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useWindowDimensions, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Transition from 'react-native-screen-transitions'
import Svg, { Path } from 'react-native-svg'

import Box from '~common/ui/Box'
import { useWebKeys } from '~helpers/useWebKeys'
import { goBackOrHome } from '~navigation/goBackOrHome'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'

import KidsBar from './KidsBar'
import type { KidsSeries, KidsStory } from './kidsCatalog'
import { decorPicture, KIDS_READER_PATH, KIDS_SERIES_PATH } from './kidsConfig'
import { useKidsProgress } from './kidsProgress'
import { useKidsSheet, useLanguageButton } from './KidsSheet'
import { KIDS } from './kidsTheme'
import {
  Chip,
  FreeToRead,
  KidsPicture,
  KidsText,
  NextStoryCard,
  StoryRow,
  useDuration,
  WoodenSign,
} from './KidsUi'
import SeriesDownload from './KidsSeriesDownload'
import KidsWaiting, { ChangingLanguage } from './KidsWaiting'
import { takeSound } from './listen/sound'
import type { Telling } from './listen/useGoingOn'
import { usePageBarRoom } from '~common/PageBar/usePageBarRoom'
import { useArrived } from './useArrived'
import { useKidsCatalog, useKidsStoryText } from './useKidsCatalog'

/** The stories' column: past that the card of the next one would grow too large. */
const MAX_WIDTH = 460

/** In landscape: the share of the page the painted land keeps on its left. */
const LAND_SHARE = 0.45

/** The painted land of a series, with its name on a wooden sign. */
const Land = ({ series }: { series: KidsSeries }) => (
  <KidsPicture
    name={decorPicture(series.background)}
    contentPosition={{ top: '40%', left: '50%' }}
    style={{ position: 'absolute', inset: 0, backgroundColor: 'transparent' }}
  />
)

/** How many stories come at once: about a screen of them. */
const BATCH = 6

/** The stories of a series along their dotted thread: the first ones, then the others in turn. */
const Stories = ({ series }: { series: KidsSeries }) => {
  const push = usePushRouteOnce()
  const { isRead } = useKidsProgress()
  const [count, setCount] = useState(BATCH)
  const next = series.stories.find(story => !isRead(story))
  const open = (story: KidsStory, listen?: Telling) =>
    push({ pathname: KIDS_READER_PATH, params: { id: story.id, ...(listen && { listen }) } })
  // The words of the series are there before a story opens.
  useKidsStoryText(series.stories[0])
  useEffect(() => {
    if (count >= series.stories.length) return
    const frame = requestAnimationFrame(() => setCount(count + BATCH))
    return () => cancelAnimationFrame(frame)
  }, [count, series])
  const shown = useSharedValue(0)
  useEffect(() => {
    shown.set(withTiming(1, { duration: 220 }))
  }, [shown])
  const fade = useAnimatedStyle(() => ({ opacity: shown.get() }))
  return (
    <Animated.View style={[{ paddingTop: 10 }, fade]}>
      {/* The thread that ties the stories together, behind their pictures. */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 79,
          top: 60,
          bottom: 70,
          width: 0,
          borderLeftWidth: 6,
          borderColor: '#e2c48c',
          borderStyle: 'dotted',
        }}
      />
      {series.stories.slice(0, count).map(story => (
        <Fragment key={story.id}>
          {story === next ? (
            <NextStoryCard
              story={story}
              onPress={() => open(story)}
              onPlay={() => {
                // Within the tap: a browser may refuse a sound that starts after the page opened.
                void takeSound()
                open(story, 'told')
              }}
            />
          ) : (
            <StoryRow story={story} read={isRead(story)} onPress={() => open(story)} />
          )}
        </Fragment>
      ))}
    </Animated.View>
  )
}

/** How high the paper rises over the foot of the land: the same curve on every width. */
const hillOf = (width: number) => Math.round(width * 0.075)

/** The arc of a circle, from one edge of the page to the other. */
const PaperHill = ({ width }: { width: number }) => {
  const rise = hillOf(width)
  const radius = (width * width) / (8 * rise) + rise / 2
  return (
    <Svg
      width={width}
      height={rise + 1}
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, bottom: 0 }}
    >
      <Path d={`M0 ${rise}A${radius} ${radius} 0 0 1 ${width} ${rise}v1H0z`} fill={KIDS.paper} />
    </Svg>
  )
}

/**
 * A series: its painted land, how far it is read, and its stories along a dotted thread. Held
 * upright all of it scrolls; in landscape the land stays on the left, and the stories scroll
 * beside it. The land comes first, and the stories once the page has opened.
 */
const Series = ({ series, changing }: { series: KidsSeries; changing: boolean }) => {
  const { t } = useTranslation()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const header = usePageBarRoom()
  const { readCount } = useKidsProgress()
  const arrived = useArrived()
  const duration = useDuration()
  // The window until it is measured, so the land is there from the first picture.
  const { width: windowWidth, height: windowHeight } = useWindowDimensions()
  const [measured, setPage] = useState<{ width: number; height: number }>()
  const page = measured ?? { width: windowWidth, height: windowHeight }
  const beside = page.width > page.height
  const landWidth = beside ? Math.round(page.width * LAND_SHARE) : page.width
  // Beside the land, only the right of the page can be hidden.
  const left = beside ? 0 : header.left
  const room = (beside ? page.width - landWidth : page.width) - left - header.right
  const width = Math.min(room, MAX_WIDTH)
  const { covered } = useKidsSheet()
  const language = useLanguageButton()
  useWebKeys({ Escape: () => goBackOrHome(router) }, usePathname() === KIDS_SERIES_PATH && !covered)
  const total = series.stories.length
  const done = readCount(series)
  return (
    <KidsBar
      left={{ icon: 'close', label: t('kids.close'), onPress: () => goBackOrHome(router) }}
      right={language}
    >
      <View
        style={{ flex: 1, flexDirection: 'row', backgroundColor: KIDS.paper }}
        onLayout={({ nativeEvent: { layout } }) =>
          setPage({ width: layout.width, height: layout.height })
        }
      >
        {beside && (
          <View
            className="items-center justify-center overflow-hidden"
            style={{ width: landWidth, paddingLeft: header.left, backgroundColor: series.color }}
          >
            <Land series={series} />
            <WoodenSign
              title={series.title}
              size={29}
              maxWidth={Math.min((landWidth - header.left) * 0.84, 340)}
            />
          </View>
        )}
        {/* At its top, a finger pulling down closes the page. */}
        <Transition.ScrollView
          // Turned, the page starts again from its top.
          key={beside ? 'beside' : 'under'}
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={{
            paddingTop: beside ? Math.max(header.top, 26) : 0,
            paddingBottom: insets.bottom + 30,
          }}
        >
          {!beside && (
            <Box
              className="overflow-hidden"
              style={{
                height: header.top + 244 + hillOf(page.width),
                backgroundColor: series.color,
              }}
            >
              <Land series={series} />
              <View
                className="flex-1 items-center justify-center"
                style={{
                  paddingTop: header.top + 24,
                  paddingBottom: 28 + hillOf(page.width),
                  paddingLeft: header.left,
                  paddingRight: header.right,
                }}
              >
                <WoodenSign title={series.title} size={27} maxWidth={Math.min(width * 0.72, 320)} />
              </View>
              <PaperHill width={page.width} />
            </Box>
          )}
          <Box className="items-center" style={{ paddingLeft: left, paddingRight: header.right }}>
            <Box style={{ width }}>
              <Box className="px-[20px]">
                <Box className="flex-row flex-wrap justify-center gap-[6px]">
                  <Chip icon="book">{t('kids.stories', { count: total })}</Chip>
                  <Chip icon="time">{duration(series.minutes)}</Chip>
                </Box>
                <Box className="flex-row items-center gap-[12px] mt-[18px] mb-[6px]">
                  <Box
                    className="flex-1 h-[16px] rounded-[8px] overflow-hidden"
                    style={{ backgroundColor: '#f0dfbf' }}
                  >
                    <Box
                      className="h-full rounded-[8px]"
                      style={{ width: `${(done / total) * 100}%`, backgroundColor: KIDS.gold }}
                    />
                  </Box>
                  <KidsText face="title">{t('kids.readOf', { count: done, total })}</KidsText>
                </Box>
              </Box>
              {arrived && (
                <>
                  {/* The second story: the first one is told for everyone. */}
                  {total > 1 && <FreeToRead story={series.stories[1]} />}
                  <Stories series={series} />
                  {/* Last, for the parent who prepares a trip: the page is first the child's. */}
                  <SeriesDownload seriesKey={series.key} />
                </>
              )}
            </Box>
          </Box>
        </Transition.ScrollView>
        {changing && <ChangingLanguage />}
      </View>
    </KidsBar>
  )
}

const KidsSeriesScreen = () => {
  const { key } = useLocalSearchParams<{ key?: string }>()
  const { data: catalog, isError, isPlaceholderData, refetch } = useKidsCatalog()
  if (!catalog) return <KidsWaiting failed={isError} onRetry={refetch} />
  const series = catalog.series.find(series => series.key === key) ?? catalog.series[0]
  return <Series series={series} changing={isPlaceholderData} />
}

export default KidsSeriesScreen
