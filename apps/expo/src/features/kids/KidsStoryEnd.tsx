// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { LinearGradient } from 'expo-linear-gradient'
import { use, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, ScrollView, View } from 'react-native'

import Box from '~common/ui/Box'

import type { KidsStory } from './kidsCatalog'
import { coverPicture } from './kidsConfig'
import { PageToneContext } from './kidsReading'
import { useKidsSheet } from './KidsSheet'
import { KIDS } from './kidsTheme'
import { EpisodeBadge, KidsIcon, type KidsIconName, KidsPicture, KidsText, People } from './KidsUi'

export type StoryEndLinks = {
  before?: KidsStory
  after?: KidsStory
  onStory: (story: KidsStory) => void
  onPath: () => void
}

/** A card laid over a story's picture, with a label pinned to its edge. */
export const PinnedCard = ({
  icon,
  label,
  color,
  size,
  children,
}: {
  icon: KidsIconName
  label: string
  color: string
  /** The letters' size, which gives the card its margins. */
  size: number
  children: ReactNode
}) => {
  const tone = use(PageToneContext)
  return (
    <View
      className="rounded-[30px] items-center"
      style={{
        paddingTop: size * 1.5,
        paddingBottom: size,
        paddingHorizontal: size * 0.8,
        backgroundColor: tone.card,
        boxShadow: `0px 5px 0px ${tone.line}, 0px 10px 26px rgba(42, 26, 10, 0.22)`,
      }}
    >
      <View
        className="absolute flex-row items-center gap-[7px] h-[36px] pl-[12px] pr-[16px] rounded-full"
        style={{ top: -18, left: 18, backgroundColor: color, transform: [{ rotate: '-2deg' }] }}
      >
        <KidsIcon name={icon} size={18} color={KIDS.white} />
        <KidsText face="title" size={17} color={KIDS.white}>
          {label}
        </KidsText>
      </View>
      {children}
    </View>
  )
}

/** A quieter way to go than the big button beside it. */
export const PillButton = ({
  icon,
  label,
  accessibilityLabel,
  onPress,
}: {
  icon: KidsIconName
  label: string
  accessibilityLabel?: string
  onPress: () => void
}) => {
  const tone = use(PageToneContext)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      className="flex-row items-center justify-center gap-[7px] min-h-[46px] px-[14px] rounded-full"
      style={{ backgroundColor: tone.card, borderWidth: 2, borderColor: tone.line }}
    >
      <KidsIcon name={icon} size={18} weight={2.8} color={tone.ink} />
      <KidsText face="title">{label}</KidsText>
    </Pressable>
  )
}

/** The question to talk about, over the story's picture. */
export const TalkCard = ({
  story,
  question,
  read,
  size,
}: {
  story: KidsStory
  question: string
  read: boolean
  size: number
}) => {
  const { t } = useTranslation()
  return (
    <PinnedCard icon="talk" label={t('kids.talkAbout')} color={KIDS.blue} size={size}>
      {/* Gold as soon as the story is read: this page is where it is. */}
      <EpisodeBadge
        story={story}
        read={read}
        size={50}
        style={{ top: -26, right: 14, transform: [{ rotate: '6deg' }] }}
      />
      <KidsText
        accessibilityRole="header"
        face="heavy"
        size={size}
        line={1.24}
        className="text-center"
      >
        {question}
      </KidsText>
    </PinnedCard>
  )
}

/** Where to go from a story that is over: the next one, in large, then the others. */
export const StoryEndLinksView = ({
  story,
  before,
  after,
  onStory,
  onPath,
  swipes = true,
}: StoryEndLinks & {
  story: KidsStory
  /** Whether many faces lie on a row that slides, rather than on several. */
  swipes?: boolean
}) => {
  const { t } = useTranslation()
  const sheet = useKidsSheet()
  const tone = use(PageToneContext)
  const people = (
    <People
      center
      people={story.people}
      size={76}
      onPress={person => sheet.open({ type: 'person', person })}
    />
  )
  return (
    <Box className="gap-[26px]">
      {story.people.length > 0 && (
        <Box className="gap-[14px]">
          <KidsText face="heavy" size={21} className="text-center">
            {t('kids.whoDidYouMeet')}
          </KidsText>
          {swipes && story.people.length > 3 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginHorizontal: -22 }}
              contentContainerStyle={{ paddingHorizontal: 22 }}
            >
              <View style={{ width: story.people.length * 92 }}>{people}</View>
            </ScrollView>
          ) : (
            people
          )}
        </Box>
      )}
      {after && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('kids.nextStory')} : ${after.title}`}
          onPress={() => onStory(after)}
          style={({ pressed }) => ({
            // On a wide page it grows, so that the picture still shows who is in it.
            aspectRatio: 2,
            minHeight: 190,
            borderRadius: 30,
            overflow: 'hidden',
            boxShadow: `0px 5px 0px ${tone.line}`,
            transform: [{ scale: pressed ? 0.98 : 1 }],
          })}
        >
          <KidsPicture
            name={coverPicture(after.id)}
            // Wider than tall: from the very top it would show the sky above the faces.
            contentPosition={{ top: '20%', left: '50%' }}
            style={{ position: 'absolute', width: '100%', height: '100%' }}
          />
          <LinearGradient
            colors={['rgba(29, 18, 7, 0)', 'rgba(29, 18, 7, 0.82)']}
            locations={[0.25, 1]}
            style={{ position: 'absolute', inset: 0 }}
          />
          <Box className="flex-1 flex-row items-end gap-[12px] p-[16px]">
            <Box className="flex-1">
              <KidsText face="title" size={15} color={KIDS.gold}>
                {t('kids.nextStory')}
              </KidsText>
              <KidsText face="heavy" size={23} color={KIDS.white} numberOfLines={2}>
                {after.title}
              </KidsText>
            </Box>
            <View
              className="w-[50px] h-[50px] rounded-full items-center justify-center"
              style={{ backgroundColor: KIDS.orange }}
            >
              <KidsIcon name="next" size={26} weight={3} color={KIDS.white} />
            </View>
          </Box>
        </Pressable>
      )}
      <Box className="flex-row flex-wrap justify-center gap-[10px]">
        {before && (
          <PillButton
            icon="back"
            label={t('kids.previous')}
            accessibilityLabel={`${t('kids.previous')} : ${before.title}`}
            onPress={() => onStory(before)}
          />
        )}
        <PillButton icon="map" label={t('kids.backToPath')} onPress={onPath} />
      </Box>
    </Box>
  )
}
