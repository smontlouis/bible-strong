import * as Haptics from 'expo-haptics'
import { useRouter, type Href } from 'expo-router'
import { useAtomValue } from 'jotai'
import { useEffect, useEffectEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { AccessibilityInfo, Platform, StyleSheet, useWindowDimensions, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg'
import { scheduleOnRN } from 'react-native-worklets'

import Box, { HStack, VStack } from '~common/ui/Box'
import { floatingShadow, radii } from '~common/ui/surfaces'
import Text from '~common/ui/Text'

import { AboveEverything } from './AboveEverything'
import { HexBadge } from './HexBadge'
import { CENTER, OUTER, VIEW, hexPath } from './hexGeometry'
import { LampIcon, OilVialIcon } from './JourneyIcons'
import { rankName } from './journeyFormat'
import { lampNewsView } from './lampFormat'
import { journeyStepPath, journeyTabPath } from './journeyRoutes'
import {
  cheerStrobi,
  dismissLampAnnouncement,
  dismissStepAnnouncement,
  lampAnnouncementsAtom,
  stepAnnouncementsAtom,
  type LampAnnouncement,
  type StepAnnouncement,
} from './stepAnnouncements'
import { badgeRank, STEP_THRESHOLDS } from './steps'

/** How long an announcement stays before it goes back up by itself. */
const SHOWN_MS = 4000
/** From a tablet's width, it comes in at the top right, as on a console; on a phone, centred. */
const WIDE = 768
const BADGE_SIZE = 46
const ENTER_SPRING = { damping: 24, stiffness: 230, mass: 0.9 }
const LEAVE = { duration: 240, easing: Easing.in(Easing.cubic) }
const FADE = { duration: 200 }
/** A swipe up this far, or this fast, sends it away. */
const SWIPE_DISTANCE = 24
const SWIPE_VELOCITY = 500

const OUTER_PATH = hexPath(CENTER.x, CENTER.y, OUTER)
const AnimatedRect = Animated.createAnimatedComponent(Rect)

/** One sweep of light across the badge, as on a metal turned to the light. */
const BadgeGleam = ({ size, play }: { size: number; play: boolean }) => {
  const sweep = useSharedValue(0)
  useEffect(() => {
    if (play)
      sweep.set(withDelay(380, withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) })))
  }, [play, sweep])
  const props = useAnimatedProps(() => ({ x: -70 + sweep.get() * 220 }))
  return (
    <Svg
      width={size}
      height={(size * VIEW.height) / VIEW.width}
      viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
    >
      <Defs>
        <ClipPath id="step-toast-hex">
          <Path d={OUTER_PATH} />
        </ClipPath>
        <LinearGradient id="step-toast-gleam" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#fff" stopOpacity={0} />
          <Stop offset="0.5" stopColor="#fff" stopOpacity={0.75} />
          <Stop offset="1" stopColor="#fff" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <G clipPath="url(#step-toast-hex)">
        <AnimatedRect
          animatedProps={props}
          y={-40}
          width={44}
          height={VIEW.height + 80}
          fill="url(#step-toast-gleam)"
          transform="rotate(20 60 75)"
        />
      </G>
    </Svg>
  )
}

type ToastProps = {
  /** What a screen reader says, and the small line above the title. */
  eyebrow: string
  title: string
  detail: string
  spoken: string
  openHint: string
  art: ReactNode
  /** The page a touch opens. */
  href: Href
  onGone: () => void
}

/** A card that slides down from under the notch, stays a few seconds, and goes back up. */
const Toast = ({ eyebrow, title, detail, spoken, openHint, art, href, onGone }: ToastProps) => {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const reduced = useReducedMotion()
  const wide = width >= WIDE
  const cardWidth = wide ? 360 : Math.min(width - 24, 420)
  const top = insets.top + (wide ? 12 : 6)
  // Far enough above the screen that its shadow is gone too.
  const away = -(top + 140)

  const shown = useSharedValue(0)
  const drag = useSharedValue(0)
  const leaving = useSharedValue(false)

  const leave = () => {
    if (leaving.get()) return
    leaving.set(true)
    shown.set(
      withTiming(0, reduced ? FADE : LEAVE, finished => {
        if (finished) scheduleOnRN(onGone)
      })
    )
  }
  const open = () => {
    // From anywhere in the app: the tabs come under the page, so Back leads to them.
    router.push(href, { withAnchor: true })
    leave()
  }

  const arrive = useEffectEvent(() => {
    shown.set(reduced ? withTiming(1, FADE) : withSpring(1, ENTER_SPRING))
    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    }
    AccessibilityInfo.announceForAccessibility(spoken)
    cheerStrobi()
  })
  const goAway = useEffectEvent(leave)
  useEffect(() => {
    arrive()
    const timer = setTimeout(goAway, SHOWN_MS)
    return () => clearTimeout(timer)
  }, [])

  const pan = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetY([-8, 8])
    .onUpdate(event => {
      // Up it follows the finger; down it only gives a little.
      drag.set(event.translationY < 0 ? event.translationY : event.translationY * 0.15)
    })
    .onEnd(event => {
      if (event.translationY < -SWIPE_DISTANCE || event.velocityY < -SWIPE_VELOCITY) leave()
      else drag.set(withSpring(0, ENTER_SPRING))
    })
  const tap = Gesture.Tap().runOnJS(true).onEnd(open)

  const style = useAnimatedStyle(() => {
    const progress = shown.get()
    return {
      opacity: reduced ? progress : Math.min(1, progress * 2.5),
      transform: [{ translateY: (reduced ? 0 : (1 - progress) * away) + drag.get() }],
    }
  })

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <GestureDetector gesture={Gesture.Race(pan, tap)}>
        <Animated.View
          accessible
          accessibilityRole="button"
          accessibilityLabel={spoken}
          accessibilityHint={openHint}
          accessibilityActions={[{ name: 'activate' }, { name: 'escape' }]}
          onAccessibilityAction={event => {
            if (event.nativeEvent.actionName === 'activate') open()
            else leave()
          }}
          className="absolute bg-surface-raised"
          style={[
            floatingShadow,
            {
              top,
              width: cardWidth,
              borderRadius: radii.sheet,
              ...(wide ? { right: 16 } : { left: (width - cardWidth) / 2 }),
            },
            style,
          ]}
        >
          <HStack className="items-center gap-3 py-2.5 pl-3 pr-5">
            {art}
            <VStack className="flex-1 gap-0.5">
              <Text
                className="text-[11px] font-semibold uppercase text-grey"
                style={{ letterSpacing: 1.4 }}
              >
                {eyebrow}
              </Text>
              <Text className="text-[15px] font-semibold text-default" numberOfLines={1}>
                {title}
              </Text>
              <Text className="text-[13px] text-grey" numberOfLines={2}>
                {detail}
              </Text>
            </VStack>
          </HStack>
        </Animated.View>
      </GestureDetector>
    </View>
  )
}

const StepToast = ({ announcement }: { announcement: StepAnnouncement }) => {
  const { t } = useTranslation()
  const reduced = useReducedMotion()
  const { family, level, more, id } = announcement
  const rank = badgeRank(level)
  const familyName = t(`journey.steps.families.${family}.name`)
  const tier = t(`journey.steps.families.${family}.tier`, {
    count: STEP_THRESHOLDS[family][level],
  })
  const title = `${familyName} · ${rankName(rank, t)}`
  const moreLabel = more > 0 ? t('journey.toast.more', { count: more }) : undefined
  const eyebrow = t('journey.toast.reached')
  return (
    <Toast
      eyebrow={eyebrow}
      title={title}
      detail={moreLabel ? `${tier} · ${moreLabel}` : tier}
      spoken={[eyebrow, title, tier, moreLabel].filter(Boolean).join(', ')}
      openHint={t('journey.toast.openHint')}
      href={journeyStepPath(family)}
      onGone={() => dismissStepAnnouncement(id)}
      art={
        <Box style={{ width: BADGE_SIZE }}>
          <HexBadge family={family} rank={rank} size={BADGE_SIZE} />
          {!reduced && <BadgeGleam size={BADGE_SIZE} play />}
        </Box>
      }
    />
  )
}

/** The lamp's word: the day held, a day caught up, a reserve earned or used. Opens the series. */
const LampToast = ({ announcement }: { announcement: LampAnnouncement }) => {
  const { t, i18n } = useTranslation()
  const { title, detail, icon } = lampNewsView(announcement.news, i18n.language, t)
  const eyebrow = t('journey.lamp.eyebrow')
  return (
    <Toast
      eyebrow={eyebrow}
      title={title}
      detail={detail}
      spoken={[eyebrow, title, detail].join(', ')}
      openHint={t('journey.lamp.openHint')}
      href={journeyTabPath('streak')}
      onGone={() => dismissLampAnnouncement(announcement.id)}
      art={
        <Box
          className="items-center justify-center"
          style={{ width: BADGE_SIZE, height: BADGE_SIZE }}
        >
          {icon === 'vial' ? <OilVialIcon full size={34} /> : <LampIcon status="lit" size={38} />}
        </Box>
      }
    />
  )
}

/**
 * The announcements of « Mon parcours » at the top of the screen: what the lamp did, then a step
 * reached, as a console announces an achievement: it slides down from
 * under the notch with a small vibration, the badge catches the light, and after a few seconds it
 * goes back up. A touch opens the badge's page; a swipe up sends it away. Above everything, sheets
 * included, as Strobi's bubble.
 */
export default function JourneyStepToast() {
  // The lamp speaks first: the day held comes before the step it may have reached.
  const lamp = useAtomValue(lampAnnouncementsAtom)[0]
  const step = useAtomValue(stepAnnouncementsAtom)[0]
  if (!lamp && !step) return null
  return (
    <AboveEverything>
      {lamp ? (
        <LampToast key={`lamp-${lamp.id}`} announcement={lamp} />
      ) : (
        <StepToast key={`step-${step!.id}`} announcement={step!} />
      )}
    </AboveEverything>
  )
}
