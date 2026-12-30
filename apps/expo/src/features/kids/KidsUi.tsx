// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import type { ImageProps } from 'expo-image'
import { use, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import Animated, { cubicBezier } from 'react-native-reanimated'
import Transition from 'react-native-screen-transitions'
import Svg, { Path } from 'react-native-svg'

import Box from '~common/ui/Box'
import Text, { type TextProps } from '~common/ui/Text'
import LanguageFlag from '~features/bible/LanguageFlag'

import type { KidsPerson, KidsStory } from './kidsCatalog'
import { coverPicture, portraitPicture } from './kidsConfig'
import { PageToneContext } from './kidsReading'
import { AGE_COLORS, cardShadow, KIDS, KIDS_FONTS } from './kidsTheme'
import { previewOf, useKidsUri } from './kidsFiles'
import KidsImage from './KidsImage'
import { storyBoundary } from './kidsTransition'
import { useKidsVoiceAccess, useListenOffer } from './listen/useKidsVoiceAccess'

const ICONS = {
  close: 'M6 6l12 12M18 6 6 18',
  back: 'M15 5l-7 7 7 7',
  talk: 'M7 5h10a3.5 3.5 0 0 1 3.5 3.5v4.5a3.5 3.5 0 0 1-3.5 3.5h-4.5l-4 3.5v-3.5H7A3.5 3.5 0 0 1 3.5 13V8.5A3.5 3.5 0 0 1 7 5z',
  next: 'M9 5l7 7-7 7',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14m9 16-4-4',
  map: 'M9 4 3 6.5v13L9 17l6 3 6-2.5v-13L15 7 9 4v13m6-10v13',
  book: 'M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5v13',
  age: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M9 10v.01M15 10v.01M8.5 14.5q3.5 3 7 0',
  time: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7.5V12l3 2',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  download: 'M12 4v11m-5-4.5 5 5 5-5M5 20h14',
  cloud: 'M7.5 19a4.5 4.5 0 0 1-.6-8.96 6 6 0 0 1 11.6 1.5A3.8 3.8 0 0 1 17.8 19z',
  letters: 'M2.5 18.5 8 5.5l5.5 13M4.5 14h7M21.5 11.5v7M21.5 15a3 3.2 0 1 0-6 0 3 3.2 0 0 0 6 0',
  language:
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M3.5 9h17M3.5 15h17M12 3c-5 5-5 13 0 18 5-5 5-13 0-18',
  play: 'M9.2 7v10l7.8-5z',
  path: 'M6 16a3 3 0 1 0 0 6 3 3 0 0 0 0-6M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15M18 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  minimize: 'M20 4l-6 6M14 5v5h5M4 20l6-6M5 14h5v5',
  pause: 'M8.4 7.2v9.6M15.6 7.2v9.6',
  warning:
    'M10.2 4.8 2.9 17a2.1 2.1 0 0 0 1.8 3.2h14.6a2.1 2.1 0 0 0 1.8-3.2L13.8 4.8a2.1 2.1 0 0 0-3.6 0M12 9.5v3.8m0 3.2v.01',
} as const
export type KidsIconName = keyof typeof ICONS

/** Drawn full: their thick round stroke gives them soft corners. */
const FULL: Partial<Record<KidsIconName, number>> = { play: 5, pause: 4.6 }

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
      fill={FULL[name] ? color : 'none'}
      stroke={color}
      strokeWidth={FULL[name] ?? weight}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
)

/** Beside what Premium opens. */
export const PremiumStar = ({ size = 20 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1-5.4-3-5.4 3 1.1-6.1-4.5-4.2 6.1-.8z"
      fill={KIDS.gold}
      stroke={KIDS.goldEdge}
      strokeWidth={1.8}
      strokeLinejoin="round"
    />
  </Svg>
)

type Face = keyof typeof KIDS_FONTS

/** Text of the section: its own faces, and the ink of the page it is on, not the app's theme. */
export const KidsText = ({
  face = 'text',
  size = 16,
  color,
  line,
  style,
  ...props
}: TextProps & { face?: Face; size?: number; color?: string; line?: number }) => {
  const tone = use(PageToneContext)
  return (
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
          color: color === KIDS.soft ? tone.soft : (color ?? tone.ink),
        },
        style as StyleProp<TextStyle>,
      ]}
    />
  )
}

export const roundBox = (size: number): ViewStyle => ({
  width: size,
  height: size,
  borderRadius: size / 2,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: KIDS.paper,
  boxShadow: cardShadow,
})
export const roundIconSize = (size: number) => Math.min(22, size / 2 + 1)

/** The size of a round button over a page. */
export const ROUND_BUTTON = 44

export const RoundButton = ({
  icon,
  flag,
  label,
  onPress,
  size = ROUND_BUTTON,
  style,
}: {
  icon: KidsIconName
  /** A language: its round flag stands in for the icon. */
  flag?: string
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
    style={({ pressed }) => [roundBox(size), { transform: [{ scale: pressed ? 0.93 : 1 }] }, style]}
  >
    {flag ? (
      <LanguageFlag language={flag} size={Math.round(size * 0.7)} />
    ) : (
      <KidsIcon name={icon} size={roundIconSize(size)} />
    )}
  </Pressable>
)

/** For a mouse, which does not swipe: an arrow on each side of a story, while it has a page there. */
export const PageArrows = ({
  previous,
  next,
  top,
}: {
  previous?: () => void
  next?: () => void
  /** Halfway down the page otherwise. */
  top?: number
}) => {
  const { t } = useTranslation()
  const place = {
    position: 'absolute',
    top: top ?? '50%',
    marginTop: top === undefined ? -22 : 0,
  } as const
  return (
    <>
      {previous && (
        <RoundButton
          icon="back"
          label={t('kids.previousPage')}
          onPress={previous}
          style={[place, { left: 14 }]}
        />
      )}
      {next && (
        <RoundButton
          icon="next"
          label={t('kids.nextPage')}
          onPress={next}
          style={[place, { right: 14 }]}
        />
      )}
    </>
  )
}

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

export const StoryChips = ({ story }: { story: KidsStory }) => {
  const { t } = useTranslation()
  const duration = useDuration()
  return (
    <Box className="flex-row flex-wrap gap-[6px]">
      <Chip icon="age" {...AGE_COLORS[story.age]}>
        {t('kids.fromAge', { age: story.age })}
      </Chip>
      <Chip icon="time">{duration(story.minutes)}</Chip>
    </Box>
  )
}

/** Where the Bible tells a story, and a sign beside the few hard ones. */
const StoryReference = ({ story }: { story: KidsStory }) => {
  const { t } = useTranslation()
  return (
    <Box className="flex-row items-center gap-[6px] mt-[2px] mb-[7px]">
      <KidsText size={14} color={KIDS.soft} className="shrink">
        {story.reference}
      </KidsText>
      {!!story.warning && (
        <Box accessible accessibilityRole="image" accessibilityLabel={t('kids.sensitive')}>
          <KidsIcon name="warning" size={18} color={KIDS.rust} weight={2.6} />
        </Box>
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

const ReadTick = () => {
  const { t } = useTranslation()
  return (
    <Box
      accessibilityLabel={t('kids.alreadyRead')}
      className="absolute -bottom-[6px] w-[34px] h-[34px] rounded-full items-center justify-center"
      style={{ right: -6, backgroundColor: KIDS.gold, borderWidth: 4, borderColor: KIDS.paper }}
    >
      <KidsIcon name="check" size={16} weight={4} color={KIDS.goldInk} />
    </Box>
  )
}

/** A picture of the section over its blurred preview, which is there before it. */
export const KidsPicture = ({
  name,
  style,
  placeholder,
  ...props
}: Omit<ImageProps, 'source' | 'placeholder'> & {
  name: string
  /** Another picture of the section, already seen, to hold its place. */
  placeholder?: string
}) => {
  const held = useKidsUri(placeholder)
  return (
    <KidsImage
      name={name}
      cachePolicy="memory-disk"
      contentFit="cover"
      // Cut from below: a face is never lost.
      contentPosition="top"
      transition={150}
      accessible={false}
      placeholder={held ? { uri: held } : previewOf(name)}
      placeholderContentFit="cover"
      {...props}
      style={[{ backgroundColor: KIDS.cream }, style]}
    />
  )
}

/** A story's picture with its number, and a tick once it is read. */
export const StoryPicture = ({
  story,
  read,
  size,
}: {
  story: KidsStory
  read: boolean
  size: number
}) => (
  <Box style={{ width: size, height: size }}>
    <KidsPicture
      name={coverPicture(story.id)}
      style={{ width: size, height: size, borderRadius: 26 }}
    />
    <EpisodeBadge story={story} read={read} style={{ top: -9, left: -9 }} />
    {read && <ReadTick />}
  </Box>
)

export const Portrait = ({ slug, size }: { slug: string; size: number }) => (
  <KidsPicture
    name={portraitPicture(slug)}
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
}) => (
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
    {/* Lists hand their rows over: a view of its own keeps no size from another story. */}
    <Transition.Boundary key={story.id} id={storyBoundary(story)} style={{ borderRadius: 26 }}>
      <StoryPicture story={story} read={read} size={112} />
    </Transition.Boundary>
    <Box className="flex-1">
      <KidsText face="title" size={19}>
        {story.title}
      </KidsText>
      <StoryReference story={story} />
      <StoryChips story={story} />
    </Box>
  </Pressable>
)

/** Has Strobi tell a story as it opens, or shows what Premium opens. */
const PlayStory = ({ story, onPlay }: { story: KidsStory; onPlay: () => void }) => {
  const { t } = useTranslation()
  const { offered, locked } = useKidsVoiceAccess(story)
  const toOffer = useListenOffer()
  if (!offered) return null
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(locked ? 'kids.listen.premium' : 'kids.listen')}
      hitSlop={6}
      onPress={locked ? toOffer : onPlay}
      style={({ pressed }) => ({
        width: 38,
        height: 38,
        borderRadius: 19,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: KIDS.orange,
        transform: [{ scale: pressed ? 0.93 : 1 }],
      })}
    >
      <KidsIcon name="play" size={22} color={KIDS.white} />
      {/* On what starts the voice, never on the story: every story is free to read. */}
      {locked && (
        <Box
          className="absolute w-[22px] h-[22px] rounded-full items-center justify-center"
          style={{ right: -8, top: -8, backgroundColor: KIDS.white }}
        >
          <PremiumStar size={17} />
        </Box>
      )}
    </Pressable>
  )
}

const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1)

/**
 * What is free in a series, for who does not have Premium: every story to read, one to hear. Known
 * after the stories are there, it opens its place among them instead of pushing them at once.
 */
export const FreeToRead = ({ story }: { story: KidsStory }) => {
  const { t } = useTranslation()
  const { offered, locked } = useKidsVoiceAccess(story)
  const shown = offered && locked
  const [atOnce] = useState(shown)
  const [height, setHeight] = useState(0)
  return (
    <Animated.View
      style={{
        height: !shown ? 0 : atOnce ? undefined : height,
        opacity: shown && (atOnce || height) ? 1 : 0,
        overflow: 'hidden',
        transitionProperty: ['height', 'opacity'],
        transitionDuration: 240,
        transitionTimingFunction: EASE_OUT,
      }}
    >
      {shown && (
        <Box
          className={atOnce ? '' : 'absolute left-0 right-0'}
          onLayout={({ nativeEvent }) => setHeight(nativeEvent.layout.height)}
        >
          <KidsText
            size={14}
            color={KIDS.soft}
            style={{ textAlign: 'center', paddingHorizontal: 28, paddingBottom: 6 }}
          >
            {t('kids.listen.free')}
          </KidsText>
        </Box>
      )}
    </Animated.View>
  )
}

/** The next story to read: a row like the others, on a card of its own that says so. */
export const NextStoryCard = ({
  story,
  onPress,
  onPlay,
}: {
  story: KidsStory
  onPress: () => void
  /** Opens the story, which Strobi tells at once. */
  onPlay: () => void
}) => {
  const { t } = useTranslation()
  const [pressed, setPressed] = useState(false)
  return (
    <Box
      style={{
        flexDirection: 'row',
        marginHorizontal: 14,
        marginVertical: 12,
        padding: 12,
        gap: 18,
        borderRadius: 34,
        backgroundColor: KIDS.white,
        boxShadow: `0px 4px 0px ${KIDS.line}, 0px 6px 18px rgba(58, 35, 11, 0.1)`,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      }}
    >
      {/* Under what it holds, not around it: a button cannot stand in another one. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('kids.readStory')}, ${story.title}`}
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        style={{ position: 'absolute', inset: 0, borderRadius: 34 }}
      />
      <Transition.Boundary
        key={story.id}
        id={storyBoundary(story)}
        pointerEvents="none"
        style={{ width: 112, minHeight: 144, borderRadius: 24 }}
      >
        <KidsPicture
          name={coverPicture(story.id)}
          contentPosition="center"
          style={{ position: 'absolute', inset: 0, borderRadius: 24 }}
        />
        <EpisodeBadge story={story} read={false} size={42} style={{ left: -10, top: -10 }} />
      </Transition.Boundary>
      <Box className="flex-1 justify-center py-[2px]" pointerEvents="box-none">
        <Box pointerEvents="none">
          <KidsText face="heavy" size={20} line={1.2}>
            {story.title}
          </KidsText>
          <StoryReference story={story} />
          <StoryChips story={story} />
        </Box>
        <Box
          className="flex-row flex-wrap items-center gap-[10px] mt-[11px]"
          pointerEvents="box-none"
        >
          <Box
            pointerEvents="none"
            className="max-w-full justify-center rounded-full px-[18px] py-[7px] min-h-[38px]"
            style={{ backgroundColor: KIDS.orange }}
          >
            <KidsText
              face="title"
              size={16}
              line={1.2}
              color={KIDS.white}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {t('kids.readStory')}
            </KidsText>
          </Box>
          <PlayStory story={story} onPlay={onPlay} />
        </Box>
      </Box>
    </Box>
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
