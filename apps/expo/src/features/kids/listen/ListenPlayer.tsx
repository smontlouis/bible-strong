// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useAtomValue } from 'jotai'
import { use, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, Pressable, View, type ViewStyle } from 'react-native'
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated'

import { AnimatedBox } from '~common/ui/Box'
import { useInert } from '~helpers/useInert'
import PremiumStar from '~features/premium/PremiumStar'
import StrobiAvatar from '~features/study-assistant/StrobiAvatar'

import { PageToneContext } from '../kidsReading'
import { KIDS } from '../kidsTheme'
import { KidsIcon, KidsText, ROUND_BUTTON } from '../KidsUi'
import { PlayerIcon, StruckIcon } from './PlayerIcon'
import PlayerTrack from './PlayerTrack'
import PlayPause from './PlayPause'
import { sentencesAtom, useToldProgress } from './telling'
import type { ListeningTrouble, useKidsListening } from './useKidsListening'
import { useListenOffer } from './useKidsVoiceAccess'
import { toggled, type VolumeSettings } from './volumes'

/** The blue of Strobi, which the disc of the player starts from. */
const STROBI = '#5b7fe5'
/** How large his body is drawn in the button. */
const BODY = 29
const DISC = 60
const BUTTON = 48
const EDGE = 14
/** What each kind of sound is filled with, light enough for its name. */
const FILLS = { voice: '#a9bdf6', background: '#ffd76b' } as const

/** The bar's height, lower on a phone lying down, and what the volumes add to it. */
const BAR = { usual: 122, low: 100 }
const VOLUMES = 118
const WIDEST = 520

/** The height of the player, with its volumes or not. */
export const playerHeight = ({ low, mixing }: { low: boolean; mixing: boolean }) =>
  (low ? BAR.low : BAR.usual) + (mixing ? VOLUMES : 0)

const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1)
/** For a surface that opens from the foot of the page. */
export const EASE_SHEET = cubicBezier(0.32, 0.72, 0, 1)
export const OPENING = 360

const fill: ViewStyle = { position: 'absolute', inset: 0 }

const BarButton = ({
  label,
  onPress,
  expanded,
  background = 'transparent',
  style,
  children,
}: {
  label: string
  onPress: () => void
  expanded?: boolean
  background?: string
  style?: ViewStyle
  children: ReactNode
}) => {
  const [pressed, setPressed] = useState(false)
  const still = useReducedMotion()
  return (
    <Animated.View
      style={{
        width: BUTTON,
        height: BUTTON,
        borderRadius: BUTTON / 2,
        backgroundColor: background,
        opacity: still && pressed ? 0.7 : 1,
        transform: [{ scale: pressed && !still ? 0.92 : 1 }],
        transitionProperty: ['transform', 'backgroundColor', 'opacity'],
        transitionDuration: 130,
        transitionTimingFunction: EASE_OUT,
        ...style,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={expanded === undefined ? undefined : { expanded }}
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
      >
        {children}
      </Pressable>
    </Animated.View>
  )
}

/** The page being told, a notch at each sentence. */
const PageTrack = ({
  page,
  seek,
  paper,
  style,
}: {
  page: number
  seek: (progress: number) => void
  /** What the notches let through. */
  paper: string
  style: ViewStyle
}) => {
  const { t } = useTranslation()
  const told = useToldProgress(page) ?? 0
  const sentences = useAtomValue(sentencesAtom)[page] ?? []
  return (
    <PlayerTrack
      value={told}
      label={t('kids.listen.move')}
      step={0.1}
      height={32}
      thickness={8}
      color={KIDS.orange}
      background={KIDS.line}
      knob={18}
      glides={false}
      onEnd={seek}
      style={style}
    >
      {sentences.slice(1).map(at => (
        <View
          key={at}
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: `${at * 100}%`,
            width: 3,
            marginLeft: -1.5,
            backgroundColor: paper,
          }}
        />
      ))}
    </PlayerTrack>
  )
}

/** A kind of sound: the button that turns it off, and how loud it is. */
const Volume = ({
  sound,
  volumes,
  onTry,
  onChange,
}: {
  sound: keyof VolumeSettings
  volumes: VolumeSettings
  onTry: (volumes: VolumeSettings) => void
  onChange: (volumes: VolumeSettings) => void
}) => {
  const { t } = useTranslation()
  const still = useReducedMotion()
  const setting = volumes[sound]
  const name = t(sound === 'voice' ? 'kids.listen.voice' : 'kids.listen.background')
  const off = setting.off || setting.value === 0
  const changed = (value: number) => ({ ...volumes, [sound]: { value, off: false } })
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <BarButton
        label={t(off ? 'kids.listen.unmute' : 'kids.listen.mute', { sound: name })}
        onPress={() => onChange({ ...volumes, [sound]: toggled(setting) })}
        background={KIDS.cream}
      >
        <StruckIcon name={sound} size={26} off={off} still={still} />
      </BarButton>
      <PlayerTrack
        value={setting.off ? 0 : setting.value}
        label={name}
        step={0.1}
        height={BUTTON}
        color={FILLS[sound]}
        background={KIDS.cream}
        onMove={value => onTry(changed(value))}
        onEnd={value => onChange(changed(value))}
        style={{ flex: 1 }}
      >
        <View style={[fill, { justifyContent: 'center', paddingLeft: 18, paddingTop: 3 }]}>
          <KidsText face="title" size={16} color={KIDS.ink} numberOfLines={1}>
            {name}
          </KidsText>
        </View>
      </PlayerTrack>
    </View>
  )
}

const NOTE = 244

/** Why the voice did not come, over the button that asks for it again. */
const Trouble = ({
  trouble,
  place,
}: {
  trouble: ListeningTrouble | undefined
  /** From the lower left corner of the button. */
  place: {
    left: number
    bottom: number
    align: 'flex-start' | 'center' | 'flex-end'
    origin: string
  }
}) => {
  const { t } = useTranslation()
  const still = useReducedMotion()
  // It keeps its words while it leaves.
  const [last, setLast] = useState(trouble)
  if (trouble && trouble !== last) setLast(trouble)
  const seen = !!trouble
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      accessibilityElementsHidden={!seen}
      importantForAccessibility={seen ? 'auto' : 'no-hide-descendants'}
      style={{
        position: 'absolute',
        left: place.left,
        bottom: place.bottom,
        width: NOTE,
        alignItems: place.align,
        opacity: seen ? 1 : 0,
        transformOrigin: place.origin,
        transform: [{ translateY: seen || still ? 0 : 6 }, { scale: seen || still ? 1 : 0.95 }],
        transitionProperty: ['opacity', 'transform'],
        transitionDuration: seen ? 200 : 140,
        // Once the player has closed into the button.
        transitionDelay: seen && !still ? 200 : 0,
        transitionTimingFunction: EASE_OUT,
      }}
    >
      {last && (
        <View
          style={{
            borderRadius: 18,
            paddingHorizontal: 15,
            paddingVertical: 10,
            backgroundColor: KIDS.paper,
            boxShadow: '0px 2px 8px rgba(58, 35, 11, 0.2)',
          }}
        >
          <KidsText size={15} color={KIDS.ink}>
            {t(`kids.listen.trouble.${last}`)}
          </KidsText>
        </View>
      )}
    </Animated.View>
  )
}

/**
 * Strobi offers to tell the story; his button then opens into the player, at the foot of the page:
 * close, one sentence back or on, stop and go on, the volumes, and the page to move along.
 */
const ListenPlayer = ({
  listening,
  page,
  shown,
  low,
  offer,
  bar,
  blended,
  mixing,
  onMixing,
}: {
  listening: ReturnType<typeof useKidsListening>
  /** The page the reader is on. */
  page: number
  shown: boolean
  /** Whether the page has little height. */
  low: boolean
  /** Where the button stands, from the lower left corner: its left edge, or its middle. */
  offer: { left: number; centred?: boolean; bottom: number }
  /** What the player takes the middle of. */
  bar: { left: number; width: number; bottom: number }
  /** On the paper of the storyteller's sentence: it has no paper of its own. */
  blended: boolean
  /** The volumes are out. */
  mixing: boolean
  onMixing: (mixing: boolean) => void
}) => {
  const {
    status,
    trouble,
    locked,
    play,
    pause,
    close,
    skip,
    seek,
    volumes,
    setVolumes,
    tryVolumes,
  } = listening
  const { t } = useTranslation()
  const toOffer = useListenOffer()
  const live = status === 'loading' || status === 'playing' || status === 'paused'
  const [offerWidth, setOfferWidth] = useState(0)
  const [pressed, setPressed] = useState(false)
  const tone = use(PageToneContext)
  const loud = live && mixing
  const whole = useInert(!shown)
  const controls = useInert(!live)
  const levels = useInert(!loud)
  // Only what fades and changes colour is left to someone who asked for less movement.
  const still = useReducedMotion()

  const width = Math.min(WIDEST, bar.width)
  const usual = low ? BAR.low : BAR.usual
  const height = live ? playerHeight({ low, mixing: loud }) : ROUND_BUTTON
  const left = live
    ? bar.left + (bar.width - width) / 2
    : offer.left - (offer.centred ? offerWidth / 2 : 0)
  const foot = live ? bar.bottom : offer.bottom
  const disc = low ? 52 : DISC
  const row = low ? 8 : 18
  /** The middle of the disc, from the lower left corner. */
  const middle = live
    ? { x: width / 2, y: row + BUTTON / 2 }
    : { x: ROUND_BUTTON / 2, y: ROUND_BUTTON / 2 }

  const moves = {
    transitionDuration: still ? 0 : OPENING,
    transitionTimingFunction: EASE_SHEET,
  }
  /** One of the marks over the disc: it takes the place of the one before it. */
  const mark = (seen: boolean, delay = 0): ViewStyle => ({
    ...fill,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: seen ? 1 : 0,
    transform: [{ scale: seen || still ? 1 : 0.6 }],
    ...({
      transitionProperty: ['opacity', 'transform'],
      transitionDuration: 180,
      transitionDelay: delay,
      transitionTimingFunction: EASE_OUT,
    } as object),
  })
  // The voice is often back at once: a wait shows only once it lasts.
  const waiting = status === 'loading' ? 260 : 0
  const press = () => {
    if (locked) toOffer()
    else if (status === 'playing' || status === 'loading') pause()
    else play(page)
  }
  const failed = status === 'failed'

  return (
    <AnimatedBox
      ref={whole}
      pointerEvents={shown ? 'box-none' : 'none'}
      accessibilityElementsHidden={!shown}
      importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
      style={{
        position: 'absolute',
        left: 0,
        bottom: 0,
        width: live ? width : offerWidth,
        height,
        // Its place comes with the words' width.
        opacity: shown && offerWidth > 0 ? 1 : 0,
        transform: [{ translateX: left }, { translateY: -foot + (shown || still ? 0 : 14) }],
        transitionProperty: ['width', 'height', 'transform', 'opacity'],
        transitionDuration: still
          ? [0, 0, 0, 200]
          : [OPENING, OPENING, offerWidth > 0 ? OPENING : 0, 200],
        transitionTimingFunction: [EASE_SHEET, EASE_SHEET, EASE_SHEET, EASE_OUT],
      }}
    >
      <Trouble
        trouble={trouble}
        place={
          !offer.centred
            ? { left: 0, bottom: ROUND_BUTTON + 8, align: 'flex-start', origin: 'bottom left' }
            : low
              ? // At the foot of the picture: the words need all the height there is.
                {
                  left: offerWidth / 2 - offer.left / 3 - 14 - NOTE,
                  bottom: 0,
                  align: 'flex-end',
                  origin: 'bottom right',
                }
              : {
                  left: offerWidth / 2 - NOTE / 2,
                  bottom: ROUND_BUTTON + 8,
                  align: 'center',
                  origin: 'bottom',
                }
        }
      />
      <Animated.View
        style={{
          ...fill,
          transform: [{ scale: pressed && !live && !still ? 0.96 : 1 }],
          transitionProperty: 'transform',
          transitionDuration: 130,
          transitionTimingFunction: EASE_OUT,
        }}
      >
        <Animated.View
          style={{
            ...fill,
            borderRadius: live ? 32 : ROUND_BUTTON / 2,
            backgroundColor: KIDS.paper,
            boxShadow: live
              ? '0px 8px 26px rgba(58, 35, 11, 0.32)'
              : '0px 2px 8px rgba(58, 35, 11, 0.2)',
            opacity: blended ? 0 : 1,
            transitionProperty: ['borderRadius', 'boxShadow', 'opacity'],
            ...moves,
          }}
        />
        <Animated.View
          style={{
            ...fill,
            borderRadius: live ? 32 : ROUND_BUTTON / 2,
            overflow: 'hidden',
            transitionProperty: 'borderRadius',
            ...moves,
          }}
        >
          <Animated.View
            ref={controls}
            pointerEvents={live ? 'auto' : 'none'}
            accessibilityElementsHidden={!live}
            importantForAccessibility={live ? 'auto' : 'no-hide-descendants'}
            aria-hidden={!live}
            style={{
              position: 'absolute',
              left: 0,
              bottom: 0,
              width,
              height: usual + VOLUMES,
              opacity: live ? 1 : 0,
              transitionProperty: 'opacity',
              transitionDuration: live ? 220 : 120,
              transitionDelay: live ? 140 : 0,
              transitionTimingFunction: EASE_OUT,
            }}
          >
            <Animated.View
              ref={levels}
              pointerEvents={loud ? 'auto' : 'none'}
              accessibilityElementsHidden={!loud}
              importantForAccessibility={loud ? 'auto' : 'no-hide-descendants'}
              aria-hidden={!loud}
              style={{
                position: 'absolute',
                left: EDGE,
                right: EDGE,
                bottom: usual,
                gap: 10,
                opacity: loud ? 1 : 0,
                transform: [{ translateY: loud || still ? 0 : 10 }],
                transitionProperty: ['opacity', 'transform'],
                transitionDuration: loud ? [220, 320] : [140, 200],
                transitionDelay: loud ? 60 : 0,
                transitionTimingFunction: EASE_OUT,
              }}
            >
              {(['voice', 'background'] as const).map(sound => (
                <Volume
                  key={sound}
                  sound={sound}
                  volumes={volumes}
                  onTry={tryVolumes}
                  onChange={setVolumes}
                />
              ))}
            </Animated.View>
            <PageTrack
              page={page}
              seek={seek}
              paper={blended ? tone.paper : KIDS.paper}
              style={{
                position: 'absolute',
                left: 22,
                right: 22,
                bottom: row + BUTTON + (low ? 6 : 11),
              }}
            />
            <View
              style={{ position: 'absolute', left: EDGE, right: EDGE, bottom: row, height: BUTTON }}
            >
              <BarButton
                label={t('kids.listen.close')}
                onPress={close}
                background={KIDS.cream}
                style={{ position: 'absolute', left: 0 }}
              >
                <KidsIcon name="close" size={24} weight={3} />
              </BarButton>
              {([-1, 1] as const).map(step => (
                <BarButton
                  key={step}
                  label={t(step < 0 ? 'kids.listen.back' : 'kids.listen.next')}
                  onPress={() => skip(step)}
                  style={{
                    position: 'absolute',
                    left: width / 2 - EDGE - BUTTON / 2 + step * 66,
                  }}
                >
                  <PlayerIcon
                    name={step < 0 ? 'back' : 'next'}
                    size={30}
                    color={blended ? tone.ink : KIDS.ink}
                  />
                </BarButton>
              ))}
              <BarButton
                label={t('kids.listen.sound')}
                onPress={() => onMixing(!mixing)}
                expanded={loud}
                background={loud ? KIDS.gold : KIDS.cream}
                style={{ position: 'absolute', right: 0 }}
              >
                <PlayerIcon name="sound" size={25} />
              </BarButton>
            </View>
          </Animated.View>
        </Animated.View>

        {/* Wider than the words, which would break at the edge of the button. */}
        <View
          pointerEvents="none"
          style={{ position: 'absolute', left: 0, bottom: 0, width: 400, flexDirection: 'row' }}
        >
          <Animated.View
            onLayout={({ nativeEvent: { layout } }) => setOfferWidth(Math.ceil(layout.width))}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              height: ROUND_BUTTON,
              // After Strobi, whose drawing has air around him.
              paddingLeft: 47,
              paddingRight: locked ? 12 : 17,
              opacity: live ? 0 : 1,
              transitionProperty: 'opacity',
              transitionDuration: live ? 100 : 200,
              transitionDelay: live ? 0 : 160,
              transitionTimingFunction: EASE_OUT,
            }}
          >
            <KidsText face="title" size={16} color={KIDS.ink} numberOfLines={1}>
              {t(failed ? 'kids.listen.failed' : 'kids.listen')}
            </KidsText>
            {locked && <PremiumStar size={18} />}
          </Animated.View>
        </View>

        {/* Strobi's blue disc goes to the middle of the player, grows and turns orange under its
            mark. */}
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: -DISC / 2,
            bottom: -DISC / 2,
            width: DISC,
            height: DISC,
            transform: [{ translateX: middle.x }, { translateY: -middle.y }],
            transitionProperty: 'transform',
            ...moves,
          }}
        >
          <Animated.View
            style={{
              ...fill,
              borderRadius: DISC / 2,
              backgroundColor: live ? KIDS.orange : STROBI,
              transform: [{ scale: ((live ? disc : BODY) / DISC) * (pressed && live ? 0.94 : 1) }],
              transitionProperty: ['transform', 'backgroundColor'],
              transitionDuration: still ? [0, 200] : pressed && live ? 130 : OPENING,
              transitionTimingFunction: EASE_SHEET,
            }}
          />
          <Animated.View
            style={{
              ...fill,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: live ? 0 : 1,
              transitionProperty: 'opacity',
              transitionDuration: 120,
              transitionDelay: live ? 0 : OPENING - 120,
              transitionTimingFunction: EASE_OUT,
            }}
          >
            {/* He looks at the picture he is about to tell: curious, he looks further to the
                right than at rest. */}
            <StrobiAvatar animation="curious" size={42} face="neutral" lookAt={[1, 0.7]} still />
          </Animated.View>
          <Animated.View style={mark(status === 'loading', waiting)}>
            {status === 'loading' && <ActivityIndicator color={KIDS.white} />}
          </Animated.View>
          <Animated.View style={mark(status === 'playing' || status === 'paused', waiting)}>
            <PlayPause paused={status === 'paused'} size={32} color={KIDS.white} />
          </Animated.View>
        </Animated.View>
        {/* One button all along: the whole offer, then the disc. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(
            locked
              ? 'kids.listen.premium'
              : failed
                ? 'kids.listen.failed'
                : status === 'paused'
                  ? 'kids.listen.resume'
                  : live
                    ? 'kids.listen.pause'
                    : 'kids.listen'
          )}
          hitSlop={live ? 0 : 6}
          onPress={press}
          onPressIn={() => setPressed(true)}
          onPressOut={() => setPressed(false)}
          style={
            live
              ? {
                  position: 'absolute',
                  left: width / 2 - DISC / 2,
                  bottom: middle.y - DISC / 2,
                  width: DISC,
                  height: DISC,
                }
              : fill
          }
        />
      </Animated.View>
    </AnimatedBox>
  )
}

export default ListenPlayer
