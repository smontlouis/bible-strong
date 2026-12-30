import { LinearGradient } from 'expo-linear-gradient'
import { createContext, use, useCallback, useEffect, useRef, type ReactNode } from 'react'
import {
  Platform,
  Pressable,
  ScrollView,
  View,
  type GestureResponderEvent,
  type ViewStyle,
} from 'react-native'
import Animated, { useReducedMotion } from 'react-native-reanimated'
import Transition from 'react-native-screen-transitions'

import { PageToneContext } from './kidsReading'
import { EASE_SHEET, OPENING } from './listen/ListenPlayer'
import { usePageTop } from './usePageTop'

const FADE = 34
/**
 * In a book on the web, the browser alone scrolls the words, and only up and down. The gesture that
 * `Transition.ScrollView` adds would take a quick finger across them before the page does, and give
 * the browser every direction back.
 */
const BookWords = Platform.OS === 'web' ? ScrollView : Transition.ScrollView
const UP_AND_DOWN = Platform.OS === 'web' ? { touchAction: 'pan-y' } : {}
/** Where the voice's line is brought back to when it comes near the foot, in shares of the page. */
const NEAR_FOOT = 0.75
const NEAR_HEAD = 0.25

type Measured = Pick<View, 'measureInWindow'>
const placeOf = (view: Measured) =>
  new Promise<{ y: number; height: number }>(resolve =>
    view.measureInWindow((_x, y, _width, height) => resolve({ y, height }))
  )

/** Keeps in sight the line being told: a text, and how much of it has been said. */
export const FollowVoiceContext = createContext<(text: Measured, said: number) => void>(() => {})

/**
 * The words of a page, which scroll under a picture or beside it that stays. They fade out at the
 * bottom, where more may come. At their top, a finger pulling down closes the story.
 */
const KidsPageScroll = ({
  shown,
  label,
  onPress,
  style,
  foot = 0,
  turned = false,
  children,
}: {
  /** Whether the page is the one read: left half read, it opens on its first words the next time. */
  shown: boolean
  label?: string
  onPress: (event: GestureResponderEvent) => void
  style: ViewStyle
  /** What stands over the foot of the page: the words rise over it. */
  foot?: number
  /** A finger across the page turns it, as in a book. */
  turned?: boolean
  children: ReactNode
}) => {
  const { paper } = use(PageToneContext)
  const { scroll, attach } = usePageTop(shown)
  const still = useReducedMotion()
  const Scroll = turned ? BookWords : Transition.ScrollView
  const frame = useRef<View>(null)
  const content = useRef<View>(null)
  const follow = useCallback(
    async (text: Measured, said: number) => {
      if (!shown || !frame.current || !content.current) return
      const [seen, all, words] = await Promise.all(
        [frame.current, content.current, text].map(placeOf)
      )
      const line = words.y + words.height * said - seen.y
      const clear = seen.height - foot
      if (line < clear * NEAR_FOOT) return
      const y = seen.y - all.y + line - clear * NEAR_HEAD
      const lowest = all.height - seen.height
      if (seen.y - all.y < lowest - 1)
        scroll.current?.scrollTo({ y: Math.min(y, lowest), animated: true })
    },
    [shown, scroll, foot]
  )
  // The voice had brought its line up; without it, the page shows its first words again.
  const covered = foot > 0
  useEffect(() => {
    if (shown && covered) return () => scroll.current?.scrollTo({ y: 0, animated: true })
  }, [shown, covered, scroll])
  return (
    <View ref={frame} collapsable={false} style={{ flex: 1, backgroundColor: paper }}>
      <Scroll
        ref={attach}
        style={[{ flex: 1 }, turned && (UP_AND_DOWN as ViewStyle)]}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{ flexGrow: 1 }}
      >
        {/* No button role: a page holds buttons of its own, and one cannot hold another. */}
        <Pressable
          ref={content}
          accessible={label ? undefined : false}
          tabIndex={label ? 0 : -1}
          accessibilityLabel={label}
          onPress={onPress}
          style={[{ flexGrow: 1 }, style]}
        >
          <FollowVoiceContext value={follow}>{children}</FollowVoiceContext>
          <Animated.View
            style={{
              height: foot,
              transitionProperty: 'height',
              transitionDuration: still ? 0 : OPENING,
              transitionTimingFunction: EASE_SHEET,
            }}
          />
        </Pressable>
      </Scroll>
      <LinearGradient
        pointerEvents="none"
        colors={[`${paper}00`, paper]}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: FADE }}
      />
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: foot + FADE,
          opacity: foot > 0 ? 1 : 0,
          transitionProperty: 'opacity',
          transitionDuration: 240,
        }}
      >
        <LinearGradient colors={[`${paper}00`, paper]} locations={[0, 0.6]} style={{ flex: 1 }} />
      </Animated.View>
    </View>
  )
}

export default KidsPageScroll
