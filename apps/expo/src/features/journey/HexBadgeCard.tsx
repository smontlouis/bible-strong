import { useState } from 'react'
import { Platform } from 'react-native'
import { useTranslation } from 'react-i18next'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg'

import Box, { VStack } from '~common/ui/Box'
import Text from '~common/ui/Text'
import { useCardMotion, type CardMotion } from '~features/entity-cards/cardMotion'
import { EntityPortraitTiltSensor } from '~features/lexique/EntityPortraitParallax'

import { METAL_COLORS } from './badgeMetals'
import { useSvgId } from './svgId'
import { formatJourneyAgo, rankName } from './journeyFormat'
import { FoilRankName, HexBadgeBackShine, HexBadgeFront } from './HexBadgeFront'
import { CENTER, INNER, OUTER, RING, VIEW, hexPath, hexWidth } from './hexGeometry'
import { familyRank, type StepFamily } from './steps'

const OUTER_PATH = hexPath(CENTER.x, CENTER.y, OUTER)
const RING_PATH = hexPath(CENTER.x, CENTER.y, RING, RING * 0.15)

/** The ink of the back, a night that holds the metals. */
const NIGHT = '#151B2E'

/** The back of a badge: its family and the nine levels, three to a metal, those reached lit. */
const HexBadgeBack = ({
  family,
  width,
  motion,
}: {
  family: StepFamily
  width: number
  motion: CardMotion
}) => {
  const { t, i18n } = useTranslation()
  const unit = width / VIEW.width
  const height = VIEW.height * unit
  const rank = familyRank(family)
  const metal = METAL_COLORS[rank?.metal ?? 'bronze']
  const rankInk = rank ? metal.light : 'rgba(244,238,223,0.55)'
  const inner = { width: hexWidth(INNER) * unit, height: 2 * INNER * unit }
  const frameId = useSvgId('hex-back-frame')
  const lockedName = rankName(undefined, t)
  // The size follows the length of the words (a bold letter is about 0.6 of its size wide), so
  // « À débloquer » fits whole: the Web does not shrink a line, and a phone shrank it too little.
  const lockedSize = Math.min(22, (inner.width * 0.8) / (lockedName.length * 0.6))
  const latest = family.reached[0]
  const dateWidth = inner.width * 0.62
  return (
    <Box style={{ width, height }}>
      <Svg width={width} height={height} viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}>
        <Defs>
          <LinearGradient id={frameId} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={metal.light} />
            <Stop offset="0.5" stopColor={metal.mid} />
            <Stop offset="1" stopColor={metal.dark} />
          </LinearGradient>
        </Defs>
        <Path d={OUTER_PATH} fill={NIGHT} />
        <Path
          d={RING_PATH}
          fill="none"
          stroke={rank ? `url(#${frameId})` : '#8A93A3'}
          strokeWidth={1.6}
        />
      </Svg>
      <HexBadgeBackShine rank={rank} width={width} motion={motion} />
      <VStack
        className="absolute items-center justify-center"
        style={{
          left: (width - inner.width) / 2,
          top: CENTER.y * unit - inner.height / 2,
          width: inner.width,
          height: inner.height,
        }}
      >
        {/* As on the back of a card: the family small, the level large in its metal, its date. */}
        <Text
          className="text-[10px] font-semibold uppercase"
          style={{ color: 'rgba(244,238,223,0.6)', letterSpacing: 1.8 }}
        >
          {t(`journey.steps.families.${family.id}.name`)}
        </Text>
        {rank ? (
          <Box style={{ marginTop: 3 * unit }}>
            <FoilRankName
              text={rankName(rank, t)}
              metal={rank.metal}
              maxWidth={inner.width * 0.8}
              size={26}
              motion={motion}
            />
          </Box>
        ) : (
          <Text
            className="font-bold text-center"
            style={{
              color: rankInk,
              marginTop: 4 * unit,
              width: inner.width * 0.8,
              fontSize: lockedSize,
            }}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {lockedName}
          </Text>
        )}
        <Svg
          width={44 * unit}
          height={10 * unit}
          viewBox="0 0 44 10"
          style={{ marginTop: 5 * unit }}
        >
          {[0, 1, 2].map(slot => (
            <Path
              key={slot}
              d={`M${slot * 15 + 3} 2.5l4.5 4.5l4.5 -4.5`}
              fill="none"
              stroke={slot < (rank?.pip ?? 0) ? rankInk : 'rgba(244,238,223,0.18)'}
              strokeWidth={2.4}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </Svg>
        {latest && (
          // Two short lines kept well inside the hexagon, which narrows below its middle.
          <VStack className="items-center" style={{ marginTop: 6 * unit, width: dateWidth }}>
            <Text
              className="text-[10px] text-center"
              style={{ color: 'rgba(244,238,223,0.45)' }}
              numberOfLines={1}
            >
              {t('journey.steps.reachedLabel')}
            </Text>
            <Text
              className="text-[10px] text-center"
              style={{ color: 'rgba(244,238,223,0.6)' }}
              // The Web does not shrink a line to fit: a long date takes a second line there.
              numberOfLines={Platform.OS === 'web' ? 2 : 1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {formatJourneyAgo(latest.date, i18n.language, t)}
            </Text>
          </VStack>
        )}
      </VStack>
    </Box>
  )
}

/**
 * A badge of « Étapes » as a card: the finger or the phone's tilt turns it and lights its foil, a
 * touch turns it over to its back. Only the opened badge is drawn this way; grids draw HexBadge.
 */
export const HexBadgeCard = ({
  family,
  width,
  moves = true,
}: {
  family: StepFamily
  width: number
  moves?: boolean
}) => {
  const { motion, gravity, touch, flipped } = useCardMotion()
  const pad = Math.round(width * 0.12)
  const height = (VIEW.height * width) / VIEW.width
  const rank = familyRank(family)

  const toLight = (x: number, y: number) => {
    'worklet'
    return { x: ((x - pad) / width) * 100, y: ((y - pad) / height) * 100 }
  }
  const pan = Gesture.Pan()
    .minDistance(0)
    .onBegin(event => {
      touch.set(toLight(event.x, event.y))
    })
    .onUpdate(event => {
      touch.set(toLight(event.x, event.y))
    })
    .onFinalize(() => {
      touch.set(null)
    })
  // The back is drawn the first time the badge turns, not with every badge opened.
  const [turned, setTurned] = useState(false)
  const tap = Gesture.Tap()
    .runOnJS(true)
    .onEnd(() => {
      setTurned(true)
      flipped.set(!flipped.get())
    })

  const frontStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 1200 }, { rotateY: `${motion.flip.get()}deg` }],
    opacity: Math.cos((motion.flip.get() * Math.PI) / 180) >= 0 ? 1 : 0,
  }))
  // The back turns with the finger or the phone as the face does, as the back of a card does:
  // the same turn, seen from behind (hence the tilt mirrored around the horizontal axis).
  const backStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1200 },
      { rotateY: `${motion.flip.get() + motion.rotateX.get() + 180}deg` },
      { rotateX: `${-motion.rotateY.get()}deg` },
    ],
    opacity: Math.cos((motion.flip.get() * Math.PI) / 180) < 0 ? 1 : 0,
  }))

  return (
    <GestureDetector gesture={Gesture.Simultaneous(pan, tap)}>
      <Box style={{ width: width + 2 * pad, height: height + 2 * pad }}>
        {moves && <EntityPortraitTiltSensor tilt={gravity} />}
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, frontStyle]}>
          <HexBadgeFront family={family.id} rank={rank} width={width} pad={pad} motion={motion} />
        </Animated.View>
        {turned && (
          <Animated.View style={[{ position: 'absolute', left: pad, top: pad }, backStyle]}>
            <HexBadgeBack family={family} width={width} motion={motion} />
          </Animated.View>
        )}
      </Box>
    </GestureDetector>
  )
}
