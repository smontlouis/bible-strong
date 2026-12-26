// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import Box from '~common/ui/Box'
import { useWorkspaceHeaderInset } from '~features/app-switcher/workspaceHeaderInset'
import { goBackOrHome } from '~navigation/goBackOrHome'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'

import type { KidsCatalog, KidsStory } from './kidsCatalog'
import { coverPicture, KIDS_READER_PATH, pagePicture } from './kidsConfig'
import { useKidsProgress } from './kidsProgress'
import { useKidsSheet } from './KidsSheet'
import KidsWaiting from './KidsWaiting'
import { KIDS } from './kidsTheme'
import {
  BigButton,
  EpisodeBadge,
  KidsIcon,
  KidsPicture,
  KidsText,
  People,
  RoundButton,
  StoryChips,
  StoryPicture,
} from './KidsUi'
import { useKidsCatalog, useKidsStoryText } from './useKidsCatalog'

const MAX_WIDTH = 640

const Neighbour = ({
  story,
  read,
  size,
  after = false,
  onPress,
}: {
  story: KidsStory | undefined
  read: boolean
  size: number
  after?: boolean
  onPress: (story: KidsStory) => void
}) => {
  const { t } = useTranslation()
  if (!story) return <Box style={{ width: size }} />
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onPress(story)}
      style={({ pressed }) => ({
        width: size,
        alignItems: after ? 'flex-end' : 'flex-start',
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Box className="flex-row items-center gap-[4px] mb-[18px]">
        {!after && <KidsIcon name="back" size={18} weight={3} color={KIDS.soft} />}
        <KidsText face="title" color={KIDS.soft}>
          {after ? t('kids.next') : t('kids.previous')}
        </KidsText>
        {after && <KidsIcon name="next" size={18} weight={3} color={KIDS.soft} />}
      </Box>
      <StoryPicture story={story} read={read} size={size} mirrored={after} />
      <KidsText face="title" size={18} className={after ? 'mt-[12px] text-right' : 'mt-[12px]'}>
        {story.title}
      </KidsText>
    </Pressable>
  )
}

const Story = ({ story, catalog }: { story: KidsStory; catalog: KidsCatalog }) => {
  const { t } = useTranslation()
  const router = useRouter()
  const push = usePushRouteOnce()
  const insets = useSafeAreaInsets()
  const headerInset = useWorkspaceHeaderInset()
  const sheet = useKidsSheet()
  const { isRead } = useKidsProgress()
  const [box, setBox] = useState({ width: 0, height: 0 })
  // The pages come while the reader looks at the cover.
  useKidsStoryText(story)
  const width = Math.min(box.width, MAX_WIDTH)
  const cover = Math.min(width, box.height * 0.62)
  const half = (width - 40 - 16) / 2
  const openStory = (other: KidsStory) => router.setParams({ id: other.id })
  return (
    <View
      style={{ flex: 1, backgroundColor: KIDS.paper }}
      onLayout={({ nativeEvent: { layout } }) =>
        setBox({ width: layout.width, height: layout.height })
      }
    >
      {width > 0 && (
        <ScrollView
          key={story.id}
          showsVerticalScrollIndicator={false}
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={{ alignItems: 'center', paddingBottom: insets.bottom + 28 }}
        >
          <KidsPicture
            uri={pagePicture(story.id, story.cover)}
            placeholder={{ uri: coverPicture(story.id) }}
            placeholderContentFit="cover"
            style={{ width, height: cover }}
          />
          <Box
            className="px-[20px] pt-[24px] rounded-t-[28px] mt-[-28px]"
            style={{ width, backgroundColor: KIDS.paper }}
          >
            <EpisodeBadge
              story={story}
              read={isRead(story)}
              size={64}
              style={{ right: 20, top: -36 }}
            />
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => sheet.open({ type: 'series', series: story.series })}
              className="pr-[84px] pb-[6px]"
            >
              <KidsText face="title" color={KIDS.rust}>
                {story.series.title}
              </KidsText>
            </Pressable>
            <KidsText accessibilityRole="header" face="heavy" size={33} line={1.12}>
              {story.title}
            </KidsText>
            <KidsText color={KIDS.soft} className="mt-[5px] mb-[11px]">
              {story.reference}
            </KidsText>
            <StoryChips story={story} pages />
            {!!story.warning && (
              <Box
                className="rounded-[18px] px-[16px] py-[12px] mt-[18px]"
                style={{ backgroundColor: '#fde3d3' }}
              >
                <KidsText>
                  <KidsText face="bold">{`${t('kids.beforeReading')} `}</KidsText>
                  {story.warning}
                </KidsText>
              </Box>
            )}
            <Box className="gap-[10px] mt-[18px]">
              <BigButton
                label={t('kids.readStory')}
                onPress={() => push({ pathname: KIDS_READER_PATH, params: { id: story.id } })}
              />
              <BigButton
                light
                icon="book"
                label={t('kids.openBook')}
                onPress={() =>
                  push({ pathname: KIDS_READER_PATH, params: { id: story.id, book: '1' } })
                }
              />
            </Box>
            {story.people.length > 0 && (
              <>
                <KidsText face="heavy" size={19} className="mt-[26px] mb-[12px]">
                  {t('kids.inThisStory')}
                </KidsText>
                <People
                  people={story.people}
                  onPress={person => sheet.open({ type: 'person', person })}
                />
              </>
            )}
            <Box className="flex-row justify-between mt-[32px]">
              <Neighbour
                story={catalog.stories[story.index - 1]}
                read={story.index > 0 && isRead(catalog.stories[story.index - 1])}
                size={half}
                onPress={openStory}
              />
              <Neighbour
                after
                story={catalog.stories[story.index + 1]}
                read={
                  story.index < catalog.stories.length - 1 &&
                  isRead(catalog.stories[story.index + 1])
                }
                size={half}
                onPress={openStory}
              />
            </Box>
          </Box>
        </ScrollView>
      )}
      <RoundButton
        icon="back"
        label={t('kids.back')}
        onPress={() => goBackOrHome(router)}
        style={{ position: 'absolute', left: Math.max(14, headerInset), top: insets.top + 12 }}
      />
    </View>
  )
}

const KidsStoryScreen = () => {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const { data: catalog, isError, refetch } = useKidsCatalog()
  if (!catalog) return <KidsWaiting failed={isError} onRetry={refetch} />
  const story = catalog.stories.find(candidate => candidate.id === id) ?? catalog.stories[0]
  return <Story story={story} catalog={catalog} />
}

export default KidsStoryScreen
