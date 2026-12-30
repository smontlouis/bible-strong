// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { use, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BackHandler, Pressable, View, type ViewStyle } from 'react-native'
import Animated, { cubicBezier } from 'react-native-reanimated'

import { saidLength, saidSentence, splitPage, type KidsStory } from '../kidsCatalog'
import { PageToneContext, useKidsReading } from '../kidsReading'
import { KIDS } from '../kidsTheme'
import { KidsText, RoundButton, ROUND_BUTTON } from '../KidsUi'
import { useSaidWords } from '../listen/telling'
import type { ListeningStatus } from '../listen/player'
import TellerPortrait, { FACE, PORTRAIT } from './TellerPortrait'
import { LINE, type Box, type TellerStage } from './stage'
import TellerScene from './TellerScene'
import type { TellerLine } from './line'
import { useTellerPose } from './useTellerPose'

const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1)
const EASE_SHEET = cubicBezier(0.32, 0.72, 0, 1)
/** She comes to the front of the page, and leaves it a little faster. */
const COMING = 540
const LEAVING = 420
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

/**
 * The storyteller. Beside the page she is a small round picture that speaks; touched, she comes to
 * the front: the circle opens over the whole page, onto her, the picture and her sentence. Touched
 * again, she goes back to her place and the book is there.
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
}) => {
  const { t } = useTranslation()
  const tone = use(PageToneContext)
  const live = status === 'loading' || status === 'playing' || status === 'paused'
  const speaking = status === 'playing'
  // She grows out of nothing with the first word, and into nothing after the last.
  const [here, setHere] = useState(false)
  useEffect(() => setHere(live), [live])
  // Its pictures are asked for once she has been touched.
  const [staged, setStaged] = useState(open)
  if (open && !staged) setStaged(true)
  const { pose, still } = useTellerPose({
    line,
    speaking,
    page,
    glance: stage.scene.melts === 'side' || !open ? [0.85, -0.5] : [0.25, -0.95],
    active: live || here,
  })

  const [touches, setTouches] = useState(0)
  useEffect(() => {
    if (!open || !controls || !speaking) return
    const timer = setTimeout(() => onControls(false), ALONE_AFTER)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, controls, speaking, touches])
  useEffect(() => {
    if (!open) return
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      onOpen(false)
      return true
    })
    return () => back.remove()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const inner = small.size - 2 * RIM
  const window = open
    ? { left: 0, top: 0, ...box }
    : { left: small.left + RIM, top: small.top + RIM, width: inner, height: inner }
  const { her, paper } = stage
  // Small, only her face is seen: the same portrait, shrunk around it.
  const share = (inner * PORTRAIT) / (FACE.size * her.size)
  const seen = (edge: number) => (edge / PORTRAIT) * her.size * share
  const moves = {
    transitionDuration: still ? 0 : open ? COMING : LEAVING,
    transitionTimingFunction: EASE_SHEET,
  }
  const alone = !controls

  return (
    <Animated.View
      pointerEvents={live ? 'box-none' : 'none'}
      accessibilityElementsHidden={!live}
      importantForAccessibility={live ? 'auto' : 'no-hide-descendants'}
      style={{
        ...fill,
        opacity: here ? 1 : 0,
        transformOrigin: [small.left + small.size / 2, small.top + small.size / 2, 0],
        transform: [{ scale: here || still ? 1 : 0.5 }],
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
        // A mouse that moves asks for the buttons.
        onPointerMove={open && !controls ? () => onControls(true) : undefined}
        onTouchStart={() => setTouches(count => count + 1)}
        style={{
          position: 'absolute',
          ...window,
          borderRadius: open ? 0 : inner / 2,
          overflow: 'hidden',
          backgroundColor: SKY,
          transitionProperty: ['left', 'top', 'width', 'height', 'borderRadius'],
          ...moves,
        }}
      >
        {/* As large as the page all along: the window opens on it. */}
        <Animated.View
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            ...box,
            transform: [{ translateX: -window.left }, { translateY: -window.top }],
            transitionProperty: 'transform',
            ...moves,
          }}
        >
          <Animated.View
            style={{
              ...fill,
              opacity: open ? 1 : 0,
              transitionProperty: 'opacity',
              transitionDuration: open ? 380 : 260,
              transitionDelay: open ? 40 : 60,
              transitionTimingFunction: EASE_OUT,
            }}
          >
            {staged && <TellerScene story={story} page={page} place={stage.scene} />}
          </Animated.View>
          <Pressable accessible={false} onPress={() => onControls(!controls)} style={fill} />
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: her.left,
              top: her.top,
              transformOrigin: 'top left',
              transform: open
                ? [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }]
                : [
                    { translateX: small.left + RIM - her.left - seen(FACE.left) },
                    { translateY: small.top + RIM - her.top - seen(FACE.top) },
                    { scale: share },
                  ],
              transitionProperty: 'transform',
              ...moves,
            }}
          >
            <TellerPortrait pose={pose} still={still} size={her.size} />
          </Animated.View>
          {/* All of her but the air around her hair. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('kids.teller.book')}
            onPress={() => onOpen(false)}
            style={{
              position: 'absolute',
              left: her.left + her.size * 0.18,
              top: her.top + her.size * 0.08,
              width: her.size * 0.64,
              height: her.size * 0.92,
            }}
          />
          <Animated.View
            style={{
              position: 'absolute',
              left: paper.left,
              top: paper.top,
              width: paper.width,
              height: paper.height,
              transform: [
                { translateY: open ? (alone ? stage.alone : 0) : box.height - paper.top + 40 },
              ],
              transitionProperty: 'transform',
              transitionDuration: still ? 0 : open ? 460 : 300,
              transitionDelay: open && !staged ? 90 : 0,
              transitionTimingFunction: EASE_SHEET,
            }}
          >
            <View
              style={{
                ...fill,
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
              onPress={() => onControls(!controls)}
              style={{
                height: stage.said,
                justifyContent: 'center',
                paddingHorizontal: paper.floats ? 30 : 22,
              }}
            >
              <Sentence page={page} text={text} size={stage.letters} />
            </Pressable>
            <Animated.View
              pointerEvents={alone ? 'none' : 'auto'}
              style={{
                position: 'absolute',
                right: 18,
                top: -ROUND_BUTTON / 2,
                opacity: alone ? 0 : 1,
                transform: [{ scale: alone && !still ? 0.8 : 1 }],
                transitionProperty: ['opacity', 'transform'],
                transitionDuration: 180,
                transitionTimingFunction: EASE_OUT,
              }}
            >
              <RoundButton
                icon="book"
                label={t('kids.teller.book')}
                onPress={() => onOpen(false)}
              />
            </Animated.View>
          </Animated.View>
        </Animated.View>
        {!open && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('kids.teller.open')}
            onPress={() => {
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
