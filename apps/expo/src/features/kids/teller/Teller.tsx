// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { use, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, BackHandler, Platform, Pressable, type ViewStyle } from 'react-native'
import Animated, {
  cubicBezier,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'

import { useHoverPointer } from '~helpers/useHoverPointer'
import { useInert } from '~helpers/useInert'

import { saidLength, saidSentence, splitPage, type KidsStory } from '../kidsCatalog'
import { PageToneContext, useKidsReading } from '../kidsReading'
import { KIDS } from '../kidsTheme'
import { KidsText, RoundButton, ROUND_BUTTON } from '../KidsUi'
import { useSaidWords } from '../listen/telling'
import type { ListeningStatus } from '../listen/player'
import TellerCast from './TellerCast'
import TellerChange from './TellerChange'
import { PORTRAIT } from './TellerPortrait'
import { LINE, type Box, type TellerStage } from './stage'
import TellerScene from './TellerScene'
import type { TellerLine } from './line'
import { TELLERS, useTellerChoice, type TellerId } from './tellers'
import { useTellerPose } from './useTellerPose'

const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1)
const EASE_SHEET = cubicBezier(0.32, 0.72, 0, 1)
/** She comes to the front of the page, and leaves it a little faster. */
const COMING = 540
const LEAVING = 420
const OPENS = Easing.bezier(0.32, 0.72, 0, 1)
/** Her picture is prepared once she has come, while nothing moves: not under a finger. */
const STAGED_AFTER = 700
/** The paper makes room for the player, and she rises behind it: nearer things move more. */
const RISING = { paper: 400, her: 480 }
const DEPTH = { her: 0.8, scene: 0.16 }
/** The circle ends out of the page: its corners are not the last to be seen, slowly. */
const BEYOND = 1.2
/** The paper around her small picture. */
const RIM = 4
/** Of a sky without a cloud: what is behind her small picture. */
const SKY = '#a9d8dc'
/** Without a gesture for as long, the buttons leave her alone with the picture. */
const ALONE_AFTER = 4000

const fill: ViewStyle = { position: 'absolute', inset: 0 }

/** The sentence being told, large, its words taking their colour as they come. */
const Sentence = ({ page, text, size }: { page: number; text: string; size: number }) => {
  const { settings } = useKidsReading()
  const { said: saidColor } = use(PageToneContext)
  const words = useSaidWords(page)
  const hidden = settings.hideSensitive
  const shown = splitPage(text, [], hidden)
    .map(part => part.text)
    .join('')
  // Before the first word, the sentence it begins.
  const [from, to] = saidSentence(text, Math.max(1, words), hidden)
  const sentence = shown.slice(from, to)
  const said = Math.max(0, saidLength(text, words, hidden) - from)
  const length = sentence.length
  const fits = length > 130 ? 0.6 : length > 88 ? 0.72 : length > 58 ? 0.84 : 1
  return (
    <Animated.View
      key={`${page}-${from}`}
      style={{
        animationName: {
          from: { opacity: 0, transform: [{ translateY: 9 }] },
          to: { opacity: 1, transform: [{ translateY: 0 }] },
        },
        animationDuration: 260,
        animationTimingFunction: EASE_OUT,
      }}
    >
      <KidsText
        size={size * fits}
        line={LINE}
        maxFontSizeMultiplier={1}
        style={{ textAlign: 'center' }}
      >
        <KidsText size={size * fits} line={LINE} maxFontSizeMultiplier={1} color={saidColor}>
          {sentence.slice(0, said)}
        </KidsText>
        {sentence.slice(said)}
      </KidsText>
    </Animated.View>
  )
}

/** A button on a corner of the paper of her sentence, which comes and goes with the others. */
const Corner = ({
  side,
  away,
  still,
  children,
}: {
  side: 'left' | 'right'
  away: boolean
  still: boolean
  children: ReactNode
}) => (
  <Animated.View
    ref={useInert(away)}
    pointerEvents={away ? 'none' : 'auto'}
    style={{
      position: 'absolute',
      [side]: 18,
      top: -ROUND_BUTTON / 2,
      opacity: away ? 0 : 1,
      transform: [{ scale: away && !still ? 0.8 : 1 }],
      transitionProperty: ['opacity', 'transform'],
      transitionDuration: 180,
      transitionTimingFunction: EASE_OUT,
    }}
  >
    {children}
  </Animated.View>
)

/**
 * The storyteller. Beside the page she is a small round picture that speaks; touched, she comes to
 * the front: the circle opens over the whole page, onto her, the picture and her sentence. A button
 * among the others sends her back to her place, and the book is there.
 */
const Teller = ({
  story,
  page,
  text,
  line,
  status,
  box,
  small,
  stage,
  controls,
  onControls,
  open,
  onOpen,
  touchedAt,
}: {
  story: KidsStory
  page: number
  text: string
  line: TellerLine
  status: ListeningStatus
  box: Box
  /** Her small picture, from the top left corner. */
  small: { left: number; top: number; size: number }
  stage: TellerStage
  controls: boolean
  onControls: (shown: boolean) => void
  open: boolean
  onOpen: (open: boolean) => void
  /** When the page was last touched, the player included. */
  touchedAt: RefObject<number>
}) => {
  const { t } = useTranslation()
  const tone = use(PageToneContext)
  const live = status === 'loading' || status === 'playing' || status === 'paused'
  const speaking = status === 'playing'
  const whole = useInert(!live)
  const mouse = useHoverPointer()
  // Its move has just called the buttons: the click that follows leaves them.
  const tapped = () => onControls(mouse || !controls)
  const [teller, choose] = useTellerChoice()
  /** Who is seen: nobody until her pictures are there, then the one before while the next come. */
  const [front, setFront] = useState<TellerId>()
  const { face } = TELLERS[front ?? teller]
  // She grows out of nothing with the first word, and into nothing after the last. At the front with
  // a story that opens, she is there before its page is seen.
  const present = live || open
  const [here, setHere] = useState(open)
  useEffect(() => setHere(present), [present])
  const [staged, setStaged] = useState(open)
  if (open && !staged) setStaged(true)
  useEffect(() => {
    if (!live) return
    const timer = setTimeout(() => setStaged(true), STAGED_AFTER)
    return () => clearTimeout(timer)
  }, [live])
  const still = useReducedMotion()
  // From 0, her small picture, to 1, the whole page. It moves transforms alone: a circle whose
  // width changed would have the page laid out again at each frame.
  const opened = useSharedValue(open ? 1 : 0)
  const goal = useRef(open)
  /** Under the finger, before the page is rendered again with what the opening changes. */
  const go = (to: boolean) => {
    if (goal.current === to) return
    goal.current = to
    const end = to ? 1 : 0
    opened.set(still ? end : withTiming(end, { duration: to ? COMING : LEAVING, easing: OPENS }))
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => go(open), [open])
  const pose = useTellerPose({
    line,
    speaking,
    page,
    glance: stage.scene.melts === 'side' || !open ? [0.85, -0.5] : [0.25, -0.95],
    active: live || here,
    opened,
  })

  useEffect(() => {
    if (!open || !controls || !speaking) return
    const since = Date.now()
    let timer: ReturnType<typeof setTimeout>
    const wait = () => {
      const left = Math.max(since, touchedAt.current) + ALONE_AFTER - Date.now()
      if (left > 0) timer = setTimeout(wait, left)
      else onControls(false)
    }
    wait()
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, controls, speaking])
  useEffect(() => {
    if (!open || Platform.OS === 'web') return
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      onOpen(false)
      return true
    })
    return () => back.remove()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const inner = small.size - 2 * RIM
  // A circle all along: open, it goes round the whole page, its middle in the page's middle. It has
  // that size from the start, shrunk to her small picture.
  const across = Math.hypot(box.width, box.height) * BEYOND
  const shrunk = inner / across
  const aside = {
    x: small.left + small.size / 2 - box.width / 2,
    y: small.top + small.size / 2 - box.height / 2,
  }
  const circle = useAnimatedStyle(() => {
    const away = 1 - opened.get()
    return {
      transform: [
        { translateX: aside.x * away },
        { translateY: aside.y * away },
        { scale: 1 - (1 - shrunk) * away },
      ],
    }
  })
  /** The opposite, exactly: the page inside stays still and as large as it is. */
  const inside = useAnimatedStyle(() => {
    const away = 1 - opened.get()
    return {
      transform: [
        { scale: 1 / (1 - (1 - shrunk) * away) },
        { translateX: -aside.x * away },
        { translateY: -aside.y * away },
      ],
    }
  })
  const { her, paper } = stage
  /** In the middle of the circle, whatever its size, then where she is about to stand. */
  const place = {
    x: her.left + her.size / 2 - box.width / 2,
    y: her.top + her.size / 2 - box.height / 2,
  }
  const kept = useAnimatedStyle(() => {
    const way = opened.get()
    return {
      transform: [
        { scale: 1 / (1 - (1 - shrunk) * (1 - way)) },
        { translateX: place.x * way },
        { translateY: place.y * way },
      ],
    }
  })
  // Small, only her face is seen: the same portrait, shrunk around it.
  const share = (inner * PORTRAIT) / (face.size * her.size)
  const seen = (edge: number) => (edge / PORTRAIT) * her.size * share
  const from = {
    x: small.left + RIM - her.left - seen(face.left),
    y: small.top + RIM - her.top - seen(face.top),
  }
  const bust = useAnimatedStyle(() => {
    const away = 1 - opened.get()
    return {
      transform: [
        { translateX: from.x * away },
        { translateY: from.y * away },
        { scale: 1 - (1 - share) * away },
      ],
    }
  })
  // Under her, the paper keeps to the foot of her bust all the way, which would be seen cut; beside
  // her, it comes from under the page.
  const below = paper.floats
    ? box.height - paper.top + 40
    : from.y + her.top + her.size * share - paper.top
  const sheet = useAnimatedStyle(() => {
    const way = opened.get()
    return { opacity: Math.min(1, way * 10), transform: [{ translateY: below * (1 - way) }] }
  })
  const scenery = useAnimatedStyle(() => ({ opacity: Math.min(1, opened.get() * 1.15) }))
  /** The button that sends her back. */
  const away = !controls || !open
  const rise = open && controls ? stage.rise : 0
  // Beside the paper, she and the picture have nothing to leave room for.
  const risen = paper.floats ? 0 : rise
  const rising = (time: number) => ({
    transitionProperty: 'transform' as const,
    transitionDuration: still ? 0 : time,
    transitionTimingFunction: EASE_SHEET,
  })
  return (
    <Animated.View
      ref={whole}
      pointerEvents={live ? 'box-none' : 'none'}
      accessibilityElementsHidden={!live}
      importantForAccessibility={live ? 'auto' : 'no-hide-descendants'}
      style={{
        ...fill,
        opacity: here ? 1 : 0,
        transformOrigin: [small.left + small.size / 2, small.top + small.size / 2, 0],
        // Come to the front with the story, she fills the page already.
        transform: [{ scale: here || still || open ? 1 : 0.5 }],
        transitionProperty: ['opacity', 'transform'],
        transitionDuration: here ? [180, 320] : [140, 200],
        transitionTimingFunction: EASE_OUT,
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: small.left,
          top: small.top,
          width: small.size,
          height: small.size,
          borderRadius: small.size / 2,
          backgroundColor: KIDS.paper,
          boxShadow: '0px 4px 16px rgba(58, 35, 11, 0.35)',
          opacity: open ? 0 : 1,
          transitionProperty: 'opacity',
          transitionDuration: 160,
          transitionDelay: open ? 0 : LEAVING - 160,
        }}
      />
      <Animated.View
        // A mouse that moves asks for the buttons. A finger moves a little in every tap.
        onPointerMove={mouse && open && !controls ? () => onControls(true) : undefined}
        style={[
          {
            position: 'absolute',
            left: (box.width - across) / 2,
            top: (box.height - across) / 2,
            width: across,
            height: across,
            borderRadius: across / 2,
            overflow: 'hidden',
            backgroundColor: SKY,
          },
          circle,
        ]}
      >
        {/* As large as the page all along: the window opens on it. */}
        <Animated.View
          style={[
            {
              position: 'absolute',
              left: (across - box.width) / 2,
              top: (across - box.height) / 2,
              ...box,
            },
            inside,
          ]}
        >
          <Animated.View style={[fill, scenery]}>
            <Animated.View
              style={{
                ...fill,
                transform: [{ translateY: -risen * DEPTH.scene }],
                ...rising(RISING.her),
              }}
            >
              {staged && <TellerScene story={story} page={page} place={stage.scene} />}
            </Animated.View>
          </Animated.View>
          <Pressable accessible={false} tabIndex={-1} onPress={tapped} style={fill} />
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: her.left,
              top: her.top,
              transform: [{ translateY: -risen * DEPTH.her }],
              ...rising(RISING.her),
            }}
          >
            <Animated.View style={[{ transformOrigin: 'top left' }, bust]}>
              <TellerCast
                teller={teller}
                front={front}
                onFront={setFront}
                pose={pose}
                still={still}
                size={her.size}
              />
            </Animated.View>
          </Animated.View>
          <Animated.View
            style={[
              {
                position: 'absolute',
                left: paper.left,
                top: paper.top,
                width: paper.width,
                height: paper.height,
              },
              sheet,
            ]}
          >
            <Animated.View style={{ transform: [{ translateY: -rise }], ...rising(RISING.paper) }}>
              <Animated.View
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: 0,
                  // Its foot stays where it is while it rises.
                  height: paper.floats ? paper.height + rise : box.height,
                  transitionProperty: 'height',
                  transitionDuration: still ? 0 : RISING.paper,
                  transitionTimingFunction: EASE_SHEET,
                  backgroundColor: tone.paper,
                  borderTopLeftRadius: 34,
                  borderTopRightRadius: 34,
                  borderBottomLeftRadius: paper.floats ? 34 : 0,
                  borderBottomRightRadius: paper.floats ? 34 : 0,
                  boxShadow: '0px -4px 26px rgba(58, 35, 11, 0.2)',
                }}
              />
              <Pressable
                accessible={false}
                tabIndex={-1}
                onPress={tapped}
                style={{
                  height: stage.said,
                  justifyContent: 'center',
                  paddingHorizontal: paper.floats ? 30 : 22,
                }}
              >
                {/* Gone at once when she leaves: it would go over the player. */}
                <Animated.View
                  style={{
                    opacity: open ? 1 : 0,
                    transitionProperty: 'opacity',
                    transitionDuration: open ? 220 : 110,
                    transitionDelay: open ? 140 : 0,
                    transitionTimingFunction: EASE_OUT,
                  }}
                >
                  <Sentence page={page} text={text} size={stage.letters} />
                </Animated.View>
              </Pressable>
              <Corner side="left" away={away} still={still}>
                <TellerChange teller={teller} waiting={front !== teller} onChange={choose} />
              </Corner>
              <Corner side="right" away={away} still={still}>
                <RoundButton
                  icon="minimize"
                  label={t('kids.teller.book')}
                  onPress={() => {
                    go(false)
                    onOpen(false)
                  }}
                />
              </Corner>
            </Animated.View>
          </Animated.View>
        </Animated.View>
        {/* A moment is not a wait: it shows only once it lasts. */}
        {!front && (
          <Animated.View
            pointerEvents="none"
            style={{
              ...fill,
              alignItems: 'center',
              justifyContent: 'center',
              animationName: { from: { opacity: 0 }, to: { opacity: 1 } },
              animationDuration: 200,
              animationDelay: 250,
              animationFillMode: 'backwards',
            }}
          >
            <Animated.View style={kept}>
              <ActivityIndicator color={KIDS.white} size={open ? 'large' : 'small'} />
            </Animated.View>
          </Animated.View>
        )}
        {!open && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('kids.teller.open')}
            onPress={() => {
              go(true)
              onControls(true)
              onOpen(true)
            }}
            style={fill}
          />
        )}
      </Animated.View>
    </Animated.View>
  )
}

export default Teller
