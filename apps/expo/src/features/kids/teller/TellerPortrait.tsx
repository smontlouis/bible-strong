import { Image } from 'expo-image'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'

import { BLINK, type TellerPose } from './useTellerPose'

/** Her portrait is painted once, in a square this wide; its parts are laid over it. */
export const PORTRAIT = 1200
/** The part of it a round bubble shows: from its left, from its top, and how wide. */
export const FACE = { left: 235, top: 235, size: 740 }

const BODY: number = require('~assets/images/kids/teller/body.webp')
const HEAD: number = require('~assets/images/kids/teller/head.webp')
const NOSE: number = require('~assets/images/kids/teller/nose.webp')
const BROWS = [
  {
    source: require('~assets/images/kids/teller/brow-left.webp') as number,
    x: 433,
    y: 455,
    size: [126, 74],
    middle: [496, 492],
    side: -1,
  },
  {
    source: require('~assets/images/kids/teller/brow-right.webp') as number,
    x: 640,
    y: 455,
    size: [124, 75],
    middle: [702, 492],
    side: 1,
  },
] as const
const EYES = [504, 695]
const EYE_Y = 580
const NECK = [605, 870]
const MOUTH = [605, 722]
/** The room the widest mouth takes around its middle. */
const MOUTH_BOX = { left: 96, top: 62, width: 192, height: 148 }

const INK = '#18100a'
const LIP = '#5e2c18'
const fill = { position: 'absolute', inset: 0 } as const
const APath = Animated.createAnimatedComponent(Path)

type Part = {
  pose: SharedValue<TellerPose>
  /** The size of a point of the portrait. */
  unit: number
}

/** What the nearer parts of a face do when it turns: they go further than it does. */
const turned = ({ headX, headY, voice }: TellerPose, depth: number, unit: number) => {
  'worklet'
  return {
    x: headX * depth * unit,
    y: (headY * depth * 0.75 + voice * 3) * unit,
  }
}

const Brow = ({ pose, unit, brow }: Part & { brow: (typeof BROWS)[number] }) => {
  const { x, y, size, middle, side } = brow
  const style = useAnimatedStyle(() => {
    const now = pose.get()
    const place = turned(now, 8, unit)
    const up = now.brows + (side < 0 ? now.lifted : -now.lifted * 0.35) + now.voice * 3
    return {
      transform: [
        { translateX: place.x },
        { translateY: place.y - up * unit },
        { rotate: `${-side * now.frown}deg` },
      ],
    }
  })
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: x * unit,
          top: y * unit,
          width: size[0] * unit,
          height: size[1] * unit,
          transformOrigin: [(middle[0] - x) * unit, (middle[1] - y) * unit, 0],
        },
        style,
      ]}
    >
      <Image source={brow.source} style={fill} />
    </Animated.View>
  )
}

const RADIUS = [17.5, 27] as const

const Eye = ({ pose, unit, x }: Part & { x: number }) => {
  const place = useAnimatedStyle(() => {
    const now = pose.get()
    const { x: aside, y } = turned(now, 8, unit)
    return {
      transform: [
        { translateX: aside + now.eyeX * 8 * unit },
        { translateY: y + now.eyeY * 7 * unit },
      ],
    }
  })
  /** From 1, open, to 0. */
  const openness = (now: TellerPose) => {
    'worklet'
    const blink = (now.clock - now.blinkAt) / BLINK
    const lid = blink > 0 && blink < 1 ? Math.abs(blink * 2 - 1) ** 0.8 : 1
    return lid * (1 - now.laugh)
  }
  const ball = useAnimatedStyle(() => {
    const now = pose.get()
    const open = openness(now)
    return {
      opacity: open > 0.16 ? 1 : 0,
      transform: [{ scaleX: 0.5 + 0.5 * now.eyes }, { scaleY: Math.max(0.01, now.eyes * open) }],
    }
  })
  const lash = useAnimatedStyle(() => {
    const now = pose.get()
    return {
      opacity: openness(now) > 0.16 ? 0 : 1,
      transform: [{ scaleY: now.laugh > 0.4 ? -1.7 : 1 }],
    }
  })
  const [across, down] = RADIUS
  const width = 60 * unit
  const height = 40 * unit
  return (
    <Animated.View style={[{ position: 'absolute', left: x * unit, top: EYE_Y * unit }, place]}>
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: -across * unit,
            top: -down * unit,
            width: 2 * across * unit,
            height: 2 * down * unit,
            borderRadius: '50%',
            backgroundColor: INK,
          },
          ball,
        ]}
      >
        <View
          style={{
            position: 'absolute',
            left: (across + 6.5 - 4.6) * unit,
            top: (down - 12.5 - 4.6) * unit,
            width: 9.2 * unit,
            height: 9.2 * unit,
            borderRadius: '50%',
            backgroundColor: '#ffffff',
          }}
        />
      </Animated.View>
      <Animated.View
        style={[{ position: 'absolute', left: -width / 2, top: -height / 2, width, height }, lash]}
      >
        <Svg width={width} height={height} viewBox="-30 -20 60 40" fill="none">
          <Path d="M-21 -3Q0 10 21 -3" stroke={INK} strokeWidth={8} strokeLinecap="round" />
        </Svg>
      </Animated.View>
    </Animated.View>
  )
}

/** The lines of a mouth around its middle, from how it is held. */
const mouthOf = ({ width, open, round, teeth, smile: wanted }: TellerPose) => {
  'worklet'
  const smile = wanted * (1 - round * 0.75) * (1 - Math.min(0.45, open / 110))
  const half = 66 * width
  const corner = -13 * smile
  const middle = 20 * smile
  const bend = half * (0.52 + 0.7 * round)
  const upper = corner + (middle - open * (0.42 + 0.24 * round) - corner) * 1.34
  const lower = corner + (middle + open * (0.8 - 0.1 * round) - corner) * 1.34
  const outline = `M${-half} ${corner}C${-bend} ${upper} ${bend} ${upper} ${half} ${corner}C${bend} ${lower} ${-bend} ${lower} ${-half} ${corner}Z`
  /** A crescent that lies on one of the lips, inside. */
  const along = (lip: number, share: number, thickness: number) => {
    const left = 1 - share
    const edge = left ** 3 * half + 3 * share * left * (left - share) * bend - share ** 3 * half
    const height = corner * (left ** 3 + share ** 3) + 3 * share * left * lip
    const deepest = corner / 4 + (3 * lip) / 4
    const curve = 2 * deepest - height
    return `M${-edge} ${height}Q0 ${curve} ${edge} ${height}Q0 ${curve + thickness} ${-edge} ${height}Z`
  }
  return {
    outline,
    line: 14 - Math.min(4.5, open * 0.16),
    teeth: along(upper, 0.17, Math.max(0, open - 6) * 0.75 * teeth),
    tongue: along(lower, 0.24, -Math.max(0, open - 10) * 0.8),
  }
}

const Mouth = ({ pose, unit }: Part) => {
  const place = useAnimatedStyle(() => {
    const { x, y } = turned(pose.get(), 10, unit)
    return { transform: [{ translateX: x }, { translateY: y }] }
  })
  const inside = useAnimatedProps(() => ({ d: mouthOf(pose.get()).outline }))
  const tongue = useAnimatedProps(() => ({ d: mouthOf(pose.get()).tongue }))
  const teeth = useAnimatedProps(() => ({ d: mouthOf(pose.get()).teeth }))
  const lips = useAnimatedProps(() => {
    const { outline, line } = mouthOf(pose.get())
    return { d: outline, strokeWidth: line }
  })
  const { left, top, width, height } = MOUTH_BOX
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: (MOUTH[0] - left) * unit,
          top: (MOUTH[1] - top) * unit,
        },
        place,
      ]}
    >
      <Svg
        width={width * unit}
        height={height * unit}
        viewBox={`${-left} ${-top} ${width} ${height}`}
        fill="none"
      >
        <APath animatedProps={inside} fill="#4a1712" />
        <APath animatedProps={tongue} fill="#d9614c" />
        <APath animatedProps={teeth} fill="#fff3e0" />
        <APath animatedProps={lips} stroke={LIP} strokeLinejoin="round" strokeLinecap="round" />
      </Svg>
    </Animated.View>
  )
}

const Nose = ({ pose, unit }: Part) => {
  const style = useAnimatedStyle(() => {
    const now = pose.get()
    return {
      transform: [{ translateX: now.headX * 13 * unit }, { translateY: now.headY * 8 * unit }],
    }
  })
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: 555 * unit,
          top: 510 * unit,
          width: 107 * unit,
          height: 183 * unit,
        },
        style,
      ]}
    >
      <Image source={NOSE} style={fill} />
    </Animated.View>
  )
}

/** The storyteller, down to her bust. */
const TellerPortrait = ({
  pose,
  still,
  size,
}: {
  pose: SharedValue<TellerPose>
  /** Someone asked for less movement: her face lives, her head stays. */
  still: boolean
  size: number
}): ReactNode => {
  const unit = size / PORTRAIT
  const moves = still ? 0 : 1
  const breath = useAnimatedStyle(() => {
    const breathes = Math.sin(pose.get().clock * 1.75) * moves
    return { transform: [{ scaleX: 1 + 0.002 * breathes }, { scaleY: 1 + 0.0045 * breathes }] }
  })
  const head = useAnimatedStyle(() => {
    const { clock, headX, headY, voice, tilt, near } = pose.get()
    const breathes = Math.sin(clock * 1.75) * moves
    const sways = Math.sin(clock * 0.62) * moves
    return {
      transform: [
        { translateX: headX * 5 * unit },
        { translateY: (-3.5 * breathes + voice * 4.5 * moves + headY * 3) * unit },
        { rotate: `${tilt * moves + sways * 0.9 + headX * 1.6 * moves}deg` },
        { scale: 1 + near * moves },
      ],
    }
  })
  const part = { pose, unit }
  return (
    <View style={{ width: size, height: size }} pointerEvents="none">
      <Animated.View style={[fill, { transformOrigin: 'bottom' }, breath]}>
        <Image source={BODY} style={fill} />
      </Animated.View>
      <Animated.View style={[fill, { transformOrigin: [NECK[0] * unit, NECK[1] * unit, 0] }, head]}>
        <Image source={HEAD} style={fill} />
        {BROWS.map(brow => (
          <Brow key={brow.side} brow={brow} {...part} />
        ))}
        {EYES.map(x => (
          <Eye key={x} x={x} {...part} />
        ))}
        <Mouth {...part} />
        <Nose {...part} />
      </Animated.View>
    </View>
  )
}

export default TellerPortrait
