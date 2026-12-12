import { useTranslation } from 'react-i18next'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg'

import Box, { HStack, VStack } from '~common/ui/Box'
import Text from '~common/ui/Text'
import { useCardMotion } from '~features/entity-cards/cardMotion'
import { EntityPortraitTiltSensor } from '~features/lexique/EntityPortraitParallax'

import { METAL_COLORS } from './badgeMetals'
import { HexBadgeFront } from './HexBadgeFront'
import { CENTER, INNER, OUTER, RING, VIEW, hexPath, hexWidth } from './hexGeometry'
import { badgeRank, familyRank, type BadgeMetal, type StepFamily } from './steps'

const OUTER_PATH = hexPath(CENTER.x, CENTER.y, OUTER)
const RING_PATH = hexPath(CENTER.x, CENTER.y, RING, RING * 0.15)
const METALS: BadgeMetal[] = ['bronze', 'silver', 'gold']

/** The ink of the back, a night that holds the metals. */
const NIGHT = '#151B2E'

/** The back of a badge: its family and the nine levels, three to a metal, those reached lit. */
const HexBadgeBack = ({ family, width }: { family: StepFamily; width: number }) => {
  const { t, i18n } = useTranslation()
  const unit = width / VIEW.width
  const height = VIEW.height * unit
  const rank = familyRank(family)
  const metal = METAL_COLORS[rank?.metal ?? 'bronze']
  const inner = { width: hexWidth(INNER) * unit, height: 2 * INNER * unit }
  const cell = Math.min(34, (inner.width * 0.62) / 3)
  return (
    <Box style={{ width, height }}>
      <Svg width={width} height={height} viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}>
        <Defs>
          <LinearGradient id="hex-back-frame" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={metal.light} />
            <Stop offset="0.5" stopColor={metal.mid} />
            <Stop offset="1" stopColor={metal.dark} />
          </LinearGradient>
        </Defs>
        <Path d={OUTER_PATH} fill={NIGHT} />
        <Path
          d={RING_PATH}
          fill="none"
          stroke={rank ? 'url(#hex-back-frame)' : '#8A93A3'}
          strokeWidth={1.6}
        />
      </Svg>
      <VStack
        className="absolute items-center justify-center"
        style={{
          left: (width - inner.width) / 2,
          top: CENTER.y * unit - inner.height / 2,
          width: inner.width,
          height: inner.height,
          gap: 4 * unit,
        }}
      >
        <Text className="text-[14px] font-semibold" style={{ color: '#F4EEDF' }}>
          {t(`journey.steps.families.${family.id}.name`)}
        </Text>
        <VStack style={{ gap: 3 * unit, marginTop: 2 * unit }}>
          {METALS.map((metalName, row) => (
            <HStack key={metalName} style={{ gap: 3 * unit }}>
              {[0, 1, 2].map(column => {
                const index = row * 3 + column
                const threshold = family.thresholds[index]
                const reached = index < family.reached.length
                const colors = METAL_COLORS[badgeRank(index).metal]
                return (
                  <Box
                    key={column}
                    className="items-center justify-center"
                    style={{
                      width: cell,
                      height: cell * 0.62,
                      borderRadius: 5,
                      backgroundColor: reached ? colors.mid : 'rgba(255,255,255,0.08)',
                      borderWidth: index === family.reached.length ? 1 : 0,
                      borderColor: colors.light,
                    }}
                  >
                    <Text
                      className="text-[9px] font-semibold"
                      style={{
                        color: reached ? colors.ink : 'rgba(244,238,223,0.55)',
                        fontVariant: ['tabular-nums'],
                      }}
                    >
                      {threshold.toLocaleString(i18n.language)}
                    </Text>
                  </Box>
                )
              })}
            </HStack>
          ))}
        </VStack>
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
  const tap = Gesture.Tap().onEnd(() => {
    flipped.set(!flipped.get())
  })

  const frontStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 1200 }, { rotateY: `${motion.flip.get()}deg` }],
    opacity: Math.cos((motion.flip.get() * Math.PI) / 180) >= 0 ? 1 : 0,
  }))
  const backStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1200 },
      { rotateY: `${motion.flip.get() + 180}deg` },
      { rotateX: `${motion.rotateY.get() * 0.5}deg` },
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
        <Animated.View style={[{ position: 'absolute', left: pad, top: pad }, backStyle]}>
          <HexBadgeBack family={family} width={width} />
        </Animated.View>
      </Box>
    </GestureDetector>
  )
}
