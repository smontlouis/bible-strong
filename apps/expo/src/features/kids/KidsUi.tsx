// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { Image, type ImageProps } from 'expo-image'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import Transition from 'react-native-screen-transitions'
import Svg, { Path } from 'react-native-svg'

import Box from '~common/ui/Box'
import Text, { type TextProps } from '~common/ui/Text'

import type { KidsPerson, KidsStory } from './kidsCatalog'
import { coverPicture, portraitPicture } from './kidsConfig'
import { AGE_COLORS, cardShadow, KIDS, KIDS_FONTS } from './kidsTheme'
import { previewOf } from './kidsPreviews'
import { storyBoundary } from './kidsTransition'

const ICONS = {
  close: 'M6 6l12 12M18 6 6 18',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14m9 16-4-4',
  map: 'M9 4 3 6.5v13L9 17l6 3 6-2.5v-13L15 7 9 4v13m6-10v13',
  book: 'M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5v13',
  age: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M9 10v.01M15 10v.01M8.5 14.5q3.5 3 7 0',
  time: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7.5V12l3 2',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  warning: 'M12 4 2.5 20h19L12 4m0 6v4m0 3v.01',
} as const
export type KidsIconName = keyof typeof ICONS

export const KidsIcon = ({
  name,
  size = 22,
  color = KIDS.ink,
  weight = 2.4,
}: {
  name: KidsIconName
  size?: number
  color?: string
  weight?: number
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d={ICONS[name]}
      stroke={color}
      strokeWidth={weight}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
)

type Face = keyof typeof KIDS_FONTS

/** Text of the section: its own faces and ink, whatever the reader's theme. */
export const KidsText = ({
  face = 'text',
  size = 16,
  color = KIDS.ink,
  line,
  style,
  ...props
}: TextProps & { face?: Face; size?: number; color?: string; line?: number }) => (
  <Text
    maxFontSizeMultiplier={1.25}
    {...props}
    style={[
      {
        fontFamily: KIDS_FONTS[face],
        fontSize: size,
        lineHeight: Math.round(
          size * (line ?? (face === 'title' || face === 'heavy' ? 1.16 : 1.4))
        ),
        color,
      },
      style as StyleProp<TextStyle>,
    ]}
  />
)

export const RoundButton = ({
  icon,
  label,
  onPress,
  size = 44,
  style,
}: {
  icon: KidsIconName
  label: string
  onPress: () => void
  size?: number
  style?: StyleProp<ViewStyle>
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    onPress={onPress}
    hitSlop={Math.max(6, (48 - size) / 2)}
    style={({ pressed }) => [
      {
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: KIDS.paper,
        boxShadow: cardShadow,
        transform: [{ scale: pressed ? 0.93 : 1 }],
      },
      style,
    ]}
  >
    <KidsIcon name={icon} size={Math.min(22, size / 2 + 1)} />
  </Pressable>
)

/** What shows over a story at a tap on it, and leaves it alone the rest of the time. */
export const storyControls = (shown: boolean) =>
  ({
    opacity: shown ? 1 : 0,
    transitionProperty: 'opacity',
    transitionDuration: 200,
  }) as const

export const BigButton = ({
  label,
  icon,
  light = false,
  onPress,
  className,
}: {
  label: string
  icon?: KidsIconName
  light?: boolean
  onPress?: () => void
  className?: string
}) => {
  const color = light ? KIDS.ink : KIDS.white
  const content = (
    <>
      {icon && <KidsIcon name={icon} color={color} />}
      <KidsText face="title" size={18} color={color} className="shrink text-center">
        {label}
      </KidsText>
    </>
  )
  const box: ViewStyle = {
    minHeight: 54,
    borderRadius: 27,
    paddingHorizontal: 22,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: light ? KIDS.cream : KIDS.orange,
  }
  // Inside a card that is itself the button, it is only drawn.
  if (!onPress)
    return (
      <Box className={className} style={box}>
        {content}
      </Box>
    )
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className={className}
      style={({ pressed }) => [box, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}
    >
      {content}
    </Pressable>
  )
}

export const Chip = ({
  icon,
  children,
  background = KIDS.cream,
  color = '#5a4a3a',
}: {
  icon: KidsIconName
  children: string
  background?: string
  color?: string
}) => (
  <Box
    className="flex-row items-center gap-[5px] h-[30px] rounded-[15px] pl-[8px] pr-[11px]"
    style={{ backgroundColor: background }}
  >
    <KidsIcon name={icon} size={17} color={color} weight={2.6} />
    <KidsText face="title" size={15} color={color} numberOfLines={1}>
      {children}
    </KidsText>
  </Box>
)

export const useDuration = () => {
  const { t } = useTranslation()
  return (minutes: number) =>
    minutes < 60
      ? t('kids.minutes', { minutes })
      : t('kids.hours', {
          hours: Math.floor(minutes / 60),
          minutes: String(minutes % 60).padStart(2, '0'),
        })
}

export const StoryChips = ({ story, warning = false }: { story: KidsStory; warning?: boolean }) => {
  const { t } = useTranslation()
  const duration = useDuration()
  return (
    <Box className="flex-row flex-wrap gap-[6px]">
      <Chip icon="age" {...AGE_COLORS[story.age]}>
        {t('kids.fromAge', { age: story.age })}
      </Chip>
      <Chip icon="time">{duration(story.minutes)}</Chip>
      {warning && !!story.warning && (
        <Chip icon="warning" background="#fbd5c0" color="#87300e">
          {t('kids.sensitive')}
        </Chip>
      )}
    </Box>
  )
}

/** A story's name and where the Bible tells it, above its first words. */
export const StoryHeading = ({ story, size }: { story: KidsStory; size: number }) => (
  <Box style={{ marginBottom: size * 0.45 }}>
    <KidsText accessibilityRole="header" face="heavy" size={size} line={1.14}>
      {story.title}
    </KidsText>
    <KidsText size={Math.max(12, size * 0.56)} color={KIDS.soft} className="mt-[2px]">
      {story.reference}
    </KidsText>
  </Box>
)

/** The episode's number, orange until the story is read, then gold. */
export const EpisodeBadge = ({
  story,
  read,
  size = 42,
  style,
}: {
  story: KidsStory
  read: boolean
  size?: number
  style?: StyleProp<ViewStyle>
}) => (
  <Box
    className="absolute items-center justify-center"
    style={[
      {
        minWidth: size,
        height: size,
        borderRadius: size / 2,
        paddingHorizontal: 7,
        borderWidth: size > 60 ? 5 : 4,
        borderColor: KIDS.paper,
        backgroundColor: read ? KIDS.gold : KIDS.orange,
        zIndex: 1,
      },
      style,
    ]}
  >
    <KidsText
      face="heavy"
      size={Math.round(size * 0.48)}
      line={1.1}
      color={read ? KIDS.goldInk : KIDS.white}
      maxFontSizeMultiplier={1}
    >
      {story.episode}
    </KidsText>
  </Box>
)

const ReadTick = ({ left = false }: { left?: boolean }) => {
  const { t } = useTranslation()
  return (
    <Box
      accessibilityLabel={t('kids.alreadyRead')}
      className="absolute -bottom-[6px] w-[34px] h-[34px] rounded-full items-center justify-center"
      style={[
        { backgroundColor: KIDS.gold, borderWidth: 4, borderColor: KIDS.paper },
        left ? { left: -6 } : { right: -6 },
      ]}
    >
      <KidsIcon name="check" size={16} weight={4} color={KIDS.goldInk} />
    </Box>
  )
}

/** A picture of the section over its blurred preview, which is there before it. */
export const KidsPicture = ({
  uri,
  style,
  placeholder,
  ...props
}: Omit<ImageProps, 'source'> & { uri: string }) => (
  <Image
    source={{ uri }}
    recyclingKey={uri}
    cachePolicy="memory-disk"
    contentFit="cover"
    transition={150}
    accessible={false}
    placeholder={placeholder ?? previewOf(uri)}
    placeholderContentFit="cover"
    {...props}
    style={[{ backgroundColor: KIDS.cream }, style]}
  />
)

/** A story's picture with its number, and a tick once it is read. */
export const StoryPicture = ({
  story,
  read,
  size,
  mirrored = false,
}: {
  story: KidsStory
  read: boolean
  size: number
  mirrored?: boolean
}) => (
  <Box style={{ width: size, height: size }}>
    <KidsPicture
      uri={coverPicture(story.id)}
      style={{ width: size, height: size, borderRadius: 26 }}
    />
    <EpisodeBadge
      story={story}
      read={read}
      style={[{ top: -9 }, mirrored ? { right: -9 } : { left: -9 }]}
    />
    {read && <ReadTick left={mirrored} />}
  </Box>
)

export const Portrait = ({ slug, size }: { slug: string; size: number }) => (
  <KidsPicture
    uri={portraitPicture(slug)}
    style={{ width: size, height: size, borderRadius: size / 2 }}
  />
)

/** Round faces to tap, each with its name. */
export const People = ({
  people,
  size = 72,
  center = false,
  onPress,
}: {
  people: KidsPerson[]
  size?: number
  center?: boolean
  onPress: (person: KidsPerson) => void
}) => (
  <Box className={`flex-row flex-wrap gap-x-[8px] gap-y-[16px] ${center ? 'justify-center' : ''}`}>
    {people.map(person => (
      <Pressable
        key={person.slug}
        accessibilityRole="button"
        onPress={() => onPress(person)}
        style={{ width: size + 8, alignItems: 'center' }}
      >
        <Portrait slug={person.slug} size={size} />
        {/* A long name shrinks rather than break in the middle. */}
        <KidsText
          face="title"
          size={/[^\s-]{10}/.test(person.name) ? 12 : 14}
          className="text-center mt-[6px]"
          numberOfLines={2}
        >
          {person.name}
        </KidsText>
      </Pressable>
    ))}
  </Box>
)

/** A story in a list: its numbered picture, its title, and who it is for. */
export const StoryRow = ({
  story,
  read,
  onPress,
}: {
  story: KidsStory
  read: boolean
  onPress: () => void
}) => {
  const { t } = useTranslation()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 18,
        paddingVertical: 11,
        paddingLeft: 26,
        paddingRight: 18,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <Transition.Boundary id={storyBoundary(story)} style={{ borderRadius: 26 }}>
        <StoryPicture story={story} read={read} size={112} />
      </Transition.Boundary>
      <Box className="flex-1">
        <KidsText face="title" size={19}>
          {story.title}
        </KidsText>
        <KidsText size={14} color={KIDS.soft} className="mt-[2px] mb-[7px]">
          {story.reference}
          {!!story.warning && (
            <KidsText face="bold" size={14} color={KIDS.rust}>
              {` · ${t('kids.sensitive')}`}
            </KidsText>
          )}
        </KidsText>
        <StoryChips story={story} />
      </Box>
    </Pressable>
  )
}

/** The next story to read, in large. */
export const NextStoryCard = ({
  story,
  width,
  onPress,
}: {
  story: KidsStory
  width: number
  onPress: () => void
}) => {
  const { t } = useTranslation()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        marginHorizontal: 18,
        marginTop: 14,
        marginBottom: 16,
        borderRadius: 30,
        backgroundColor: KIDS.white,
        boxShadow: `0px 5px 0px ${KIDS.line}`,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      <Transition.Boundary id={storyBoundary(story)} style={{ borderRadius: 30 }}>
        <KidsPicture
          uri={coverPicture(story.id)}
          contentPosition={{ top: '46%', left: '50%' }}
          style={{
            width: '100%',
            height: Math.min(236, width * 0.6),
            borderTopLeftRadius: 30,
            borderTopRightRadius: 30,
          }}
        />
      </Transition.Boundary>
      <EpisodeBadge story={story} read={false} size={56} style={{ left: -8, top: -10 }} />
      <Box className="px-[18px] pt-[16px] pb-[18px]">
        <KidsText face="heavy" size={25}>
          {story.title}
        </KidsText>
        <KidsText size={15} color={KIDS.soft} className="mt-[4px] mb-[11px]">
          {story.reference}
        </KidsText>
        <StoryChips story={story} warning />
        <BigButton label={t('kids.readStory')} className="mt-[15px]" />
      </Box>
    </Pressable>
  )
}

/** A wooden board on two posts: the name of a period or of a series. */
export const WoodenSign = ({
  title,
  subtitle,
  size = 22,
  maxWidth,
  scale = 1,
}: {
  title: string
  subtitle?: string
  size?: number
  maxWidth: number
  scale?: number
}): ReactNode => (
  <Box style={{ maxWidth, transform: [{ rotate: '-1.5deg' }, { scale }] }}>
    {/* Its shadow on the ground, where the posts stand. */}
    <Box
      style={{
        position: 'absolute',
        left: '6%',
        right: '6%',
        bottom: -33,
        height: 15,
        borderRadius: '50%',
        backgroundColor: 'rgba(42, 26, 10, 0.2)',
      }}
    />
    {/* Spaced by flex: placed by percentage, they stood off a short board on Android. */}
    <Box
      className="absolute left-0 right-0 flex-row"
      style={{ bottom: -26, height: 40 }}
      pointerEvents="none"
    >
      <Box style={{ flex: 20 }} />
      <Box className="rounded-b-[4px]" style={{ width: 9, backgroundColor: KIDS.woodDark }} />
      <Box style={{ flex: 54 }} />
      <Box className="rounded-b-[4px]" style={{ width: 9, backgroundColor: KIDS.woodDark }} />
      <Box style={{ flex: 26 }} />
    </Box>
    <Box
      className="items-center rounded-[12px] px-[24px] pt-[11px] pb-[12px]"
      style={{
        backgroundColor: KIDS.wood,
        boxShadow: `inset 0px -5px 0px ${KIDS.woodDark}, inset 0px 3px 0px #a5673a`,
      }}
    >
      <KidsText
        accessibilityRole="header"
        face="heavy"
        size={size}
        color={KIDS.woodText}
        className="text-center"
      >
        {title}
      </KidsText>
      {!!subtitle && (
        <KidsText size={14} color="#f6dfba" className="text-center">
          {subtitle}
        </KidsText>
      )}
    </Box>
  </Box>
)

/** The story before or after, with its picture. */
export const Neighbour = ({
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
