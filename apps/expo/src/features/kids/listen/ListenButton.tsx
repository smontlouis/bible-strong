// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, Pressable, View, type ViewStyle } from 'react-native'
import Animated, {
  cubicBezier,
  useReducedMotion,
  type AnimatedStyle,
} from 'react-native-reanimated'

import { AnimatedBox } from '~common/ui/Box'
import StrobiAvatar from '~features/study-assistant/StrobiAvatar'

import { cardShadow, KIDS } from '../kidsTheme'
import { KidsText, PremiumStar, ROUND_BUTTON } from '../KidsUi'
import PlayPause from './PlayPause'
import type { useKidsListening } from './useKidsListening'
import { useListenOffer } from './useKidsVoiceAccess'

/** The blue of Strobi, which the disc of the player starts from. */
const STROBI = '#5b7fe5'
/** How large his body is drawn in the button, for a disc as large as it. */
const BODY = 29 / ROUND_BUTTON

const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1)
/** For what moves or changes shape on the page. */
const EASE_IN_OUT = cubicBezier(0.77, 0, 0.175, 1)
const MORPH = 280

const layer: ViewStyle = { position: 'absolute', left: 0, top: 0, height: ROUND_BUTTON }

/** Over the picture: Strobi offers to tell the story, then a round button to stop and go on. */
const ListenButton = ({
  status,
  locked,
  page,
  play,
  pause,
  shown,
  style,
}: Pick<ReturnType<typeof useKidsListening>, 'status' | 'locked' | 'play' | 'pause'> & {
  /** The page the reader is on. */
  page: number
  shown: boolean
  style: ViewStyle
}) => {
  const { t } = useTranslation()
  const toOffer = useListenOffer()
  const idle = status === 'idle' || status === 'ended' || status === 'failed'
  const label = t(
    status === 'failed'
      ? 'kids.listen.failed'
      : idle
        ? 'kids.listen'
        : status === 'paused'
          ? 'kids.listen.resume'
          : 'kids.listen.pause'
  )
  const press = () => {
    if (locked) toOffer()
    else if (idle || status === 'paused') play(page)
    else pause()
  }
  const [width, setWidth] = useState(0)
  const [pressed, setPressed] = useState(false)
  // Only what fades and changes colour is left to someone who asked for less movement.
  const still = useReducedMotion()
  /** One of the marks over the disc: it takes the place of the one before it. */
  const mark = (seen: boolean): AnimatedStyle<ViewStyle> => ({
    ...layer,
    width: ROUND_BUTTON,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: seen ? 1 : 0,
    transform: [{ scale: seen || still ? 1 : 0.6 }],
    transitionProperty: ['opacity', 'transform'],
    transitionDuration: 180,
    // Strobi goes first.
    transitionDelay: seen ? 90 : 0,
    transitionTimingFunction: EASE_OUT,
  })
  return (
    <AnimatedBox
      pointerEvents={shown ? 'auto' : 'none'}
      accessibilityElementsHidden={!shown}
      importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
      style={[
        {
          position: 'absolute',
          opacity: shown ? 1 : 0,
          transform: [{ scale: still ? 1 : pressed ? 0.95 : shown ? 1 : 0.92 }],
          transitionProperty: ['opacity', 'transform'],
          transitionDuration: pressed ? 120 : 200,
          transitionTimingFunction: EASE_OUT,
        },
        style,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={locked ? t('kids.listen.premium') : label}
        hitSlop={6}
        onPress={press}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        style={{ height: ROUND_BUTTON, width: idle ? width : ROUND_BUTTON }}
      >
        {/* The parts stay where they are and only change: the pill closes around Strobi, whose
            blue disc grows and turns orange under the mark of the player. */}
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          aria-hidden
          style={{ ...layer, width: ROUND_BUTTON }}
        >
          <Animated.View
            style={{
              ...layer,
              width: idle ? width : ROUND_BUTTON,
              borderRadius: ROUND_BUTTON / 2,
              backgroundColor: KIDS.paper,
              boxShadow: cardShadow,
              transitionProperty: 'width',
              transitionDuration: still ? 0 : MORPH,
              transitionTimingFunction: EASE_IN_OUT,
            }}
          />
          {/* Wider than the words, which would break at the edge of the closed pill. */}
          <View style={{ ...layer, width: 400, flexDirection: 'row' }}>
            <Animated.View
              onLayout={({ nativeEvent: { layout } }) => setWidth(Math.ceil(layout.width))}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                height: ROUND_BUTTON,
                // After Strobi, whose drawing has air around him.
                paddingLeft: 47,
                paddingRight: locked ? 12 : 17,
                opacity: idle ? 1 : 0,
                transform: [{ translateX: idle || still ? 0 : -10 }],
                transitionProperty: ['opacity', 'transform'],
                transitionDuration: idle ? 200 : 120,
                transitionDelay: idle ? 120 : 0,
                transitionTimingFunction: EASE_OUT,
              }}
            >
              <KidsText face="title" size={16} numberOfLines={1}>
                {t(status === 'failed' ? 'kids.listen.failed' : 'kids.listen')}
              </KidsText>
              {locked && <PremiumStar size={18} />}
            </Animated.View>
          </View>
          <Animated.View
            style={{
              ...layer,
              width: ROUND_BUTTON,
              borderRadius: ROUND_BUTTON / 2,
              backgroundColor: idle ? STROBI : KIDS.orange,
              transform: [{ scale: idle ? BODY : 1 }],
              transitionProperty: ['transform', 'backgroundColor'],
              transitionDuration: still ? 0 : MORPH,
              transitionTimingFunction: EASE_IN_OUT,
            }}
          />
          <Animated.View
            style={{
              ...layer,
              justifyContent: 'center',
              opacity: idle ? 1 : 0,
              transitionProperty: 'opacity',
              transitionDuration: 120,
              transitionDelay: idle ? MORPH - 100 : 0,
              transitionTimingFunction: EASE_OUT,
            }}
          >
            {/* He looks up at the picture he is about to tell, from its lower left: curious, he
                looks further to the right than at rest. */}
            <StrobiAvatar animation="curious" size={42} face="neutral" lookAt={[1, 0.7]} still />
          </Animated.View>
          <Animated.View style={mark(status === 'loading')}>
            {status === 'loading' && <ActivityIndicator color={KIDS.white} />}
          </Animated.View>
          <Animated.View style={mark(status === 'playing' || status === 'paused')}>
            <PlayPause paused={status === 'paused'} size={26} color={KIDS.white} />
          </Animated.View>
        </View>
      </Pressable>
    </AnimatedBox>
  )
}

export default ListenButton
