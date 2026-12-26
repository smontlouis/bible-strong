// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'
import Box from '~common/ui/Box'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import { heroesOf, type KidsSeries, type KidsStory } from '../kidsCatalog'
import { decorPicture, KIDS_STORY_PATH } from '../kidsConfig'
import { useKidsProgress } from '../kidsProgress'
import { useKidsSheet } from '../KidsSheet'
import { KIDS } from '../kidsTheme'
import {
  Chip,
  KidsPicture,
  KidsText,
  NextStoryCard,
  People,
  StoryRow,
  useDuration,
  WoodenSign,
} from '../KidsUi'
import { useKidsCatalog } from '../useKidsCatalog'

/** A series: its painted land, the people in it, and its stories along a dotted thread. */
const SeriesSheet = ({ series, width }: { series: KidsSeries; width: number }) => {
  const { t } = useTranslation()
  const { data: catalog } = useKidsCatalog()
  const { isRead, readCount } = useKidsProgress()
  const duration = useDuration()
  const sheet = useKidsSheet()
  const push = usePushRouteOnce()
  const total = series.stories.length
  const done = readCount(series)
  const next = series.stories.find(story => !isRead(story))
  const heroes = catalog ? heroesOf(series, catalog) : []
  const openStory = (story: KidsStory) => {
    sheet.close()
    push({ pathname: KIDS_STORY_PATH, params: { id: story.id } })
  }
  return (
    <Box>
      <Box className="h-[218px] overflow-hidden" style={{ backgroundColor: series.color }}>
        <KidsPicture
          uri={decorPicture(series.background)}
          contentPosition={{ top: '40%', left: '50%' }}
          style={{ position: 'absolute', inset: 0, backgroundColor: 'transparent' }}
        />
        <View
          className="flex-1 items-center justify-center"
          style={{ paddingRight: 24, paddingBottom: 56 }}
        >
          <WoodenSign title={series.title} size={25} maxWidth={Math.min(width * 0.62, 260)} />
        </View>
        <View
          style={{
            position: 'absolute',
            left: '-6%',
            right: '-6%',
            bottom: -34,
            height: 58,
            borderTopLeftRadius: width,
            borderTopRightRadius: width,
            backgroundColor: KIDS.paper,
          }}
        />
      </Box>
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
        {heroes.length > 0 && (
          <Box className="mt-[18px]">
            <People
              center
              people={heroes}
              onPress={person => sheet.open({ type: 'person', person })}
            />
          </Box>
        )}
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
              <NextStoryCard story={story} width={width} onPress={() => openStory(story)} />
            ) : (
              <StoryRow story={story} read={isRead(story)} onPress={() => openStory(story)} />
            )}
          </Fragment>
        ))}
      </Box>
    </Box>
  )
}

export default SeriesSheet
