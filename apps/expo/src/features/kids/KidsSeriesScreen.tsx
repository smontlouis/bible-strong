// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Transition from 'react-native-screen-transitions'

import Box from '~common/ui/Box'
import { goBackOrHome } from '~navigation/goBackOrHome'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'

import KidsBar from './KidsBar'
import type { KidsSeries, KidsStory } from './kidsCatalog'
import { decorPicture, KIDS_READER_PATH } from './kidsConfig'
import { useKidsProgress } from './kidsProgress'
import { KIDS } from './kidsTheme'
import {
  Chip,
  KidsPicture,
  KidsText,
  NextStoryCard,
  StoryRow,
  useDuration,
  WoodenSign,
} from './KidsUi'
import KidsWaiting from './KidsWaiting'
import { useKidsHeader } from './useKidsHeader'
import { useKidsCatalog, useKidsStoryText } from './useKidsCatalog'

const MAX_WIDTH = 640

/** A series: its painted land, how far it is read, and its stories along a dotted thread. */
const Series = ({ series }: { series: KidsSeries }) => {
  const { t } = useTranslation()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const header = useKidsHeader()
  const { isRead, readCount } = useKidsProgress()
  const duration = useDuration()
  const push = usePushRouteOnce()
  const [page, setPage] = useState(0)
  const width = Math.min(page - header.left - header.right, MAX_WIDTH)
  const total = series.stories.length
  const done = readCount(series)
  const next = series.stories.find(story => !isRead(story))
  // The words of the series are there before a story opens.
  useKidsStoryText(series.stories[0])
  const openStory = (story: KidsStory) =>
    push({ pathname: KIDS_READER_PATH, params: { id: story.id } })
  return (
    <KidsBar left={{ icon: 'close', label: t('kids.close'), onPress: () => goBackOrHome(router) }}>
      <View
        style={{ flex: 1, backgroundColor: KIDS.paper }}
        onLayout={({ nativeEvent }) => setPage(nativeEvent.layout.width)}
      >
        {page > 0 && (
          // At its top, a finger pulling down closes the page.
          <Transition.ScrollView
            style={{ flex: 1 }}
            showsVerticalScrollIndicator={false}
            contentInsetAdjustmentBehavior="never"
            contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}
          >
            <Box
              className="overflow-hidden"
              style={{ height: header.top + 268, backgroundColor: series.color }}
            >
              <KidsPicture
                uri={decorPicture(series.background)}
                contentPosition={{ top: '40%', left: '50%' }}
                style={{ position: 'absolute', inset: 0, backgroundColor: 'transparent' }}
              />
              <View
                className="flex-1 items-center justify-center"
                style={{
                  paddingTop: header.top + 24,
                  paddingBottom: 52,
                  paddingLeft: header.left,
                  paddingRight: header.right,
                }}
              >
                <WoodenSign title={series.title} size={27} maxWidth={Math.min(width * 0.72, 320)} />
              </View>
              <View
                style={{
                  position: 'absolute',
                  left: '-6%',
                  right: '-6%',
                  bottom: -34,
                  height: 58,
                  borderTopLeftRadius: page,
                  borderTopRightRadius: page,
                  backgroundColor: KIDS.paper,
                }}
              />
            </Box>
            <Box
              className="items-center"
              style={{ paddingLeft: header.left, paddingRight: header.right }}
            >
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
                <Box className="pt-[10px]">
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
                  {series.stories.map(story => (
                    <Fragment key={story.id}>
                      {story === next ? (
                        <NextStoryCard
                          story={story}
                          width={width}
                          onPress={() => openStory(story)}
                        />
                      ) : (
                        <StoryRow
                          story={story}
                          read={isRead(story)}
                          onPress={() => openStory(story)}
                        />
                      )}
                    </Fragment>
                  ))}
                </Box>
              </Box>
            </Box>
          </Transition.ScrollView>
        )}
      </View>
    </KidsBar>
  )
}

const KidsSeriesScreen = () => {
  const { key } = useLocalSearchParams<{ key?: string }>()
  const { data: catalog, isError, refetch } = useKidsCatalog()
  if (!catalog) return <KidsWaiting failed={isError} onRetry={refetch} />
  return <Series series={catalog.series.find(series => series.key === key) ?? catalog.series[0]} />
}

export default KidsSeriesScreen
