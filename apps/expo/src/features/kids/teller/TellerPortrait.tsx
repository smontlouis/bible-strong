import { Image } from 'expo-image'
import { useRef, type ReactNode } from 'react'
import { View } from 'react-native'
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'

import type { TellerLook } from './tellers'
import { BLINK, type TellerPose } from './useTellerPose'

/** Her portrait is painted once, in a square this wide; its parts are laid over it. */
export const PORTRAIT = 1200
/** The room the widest mouth takes around its middle. */
const MOUTH_BOX = { left: 96, top: 62, width: 192, height: 148 }

const INK = '#18100a'
const fill = { position: 'absolute', inset: 0 } as const
const APath = Animated.createAnimatedComponent(Path)

type Part = {
  pose: SharedValue<TellerPose>
  /** The size of a point of the portrait. */
  unit: number
  look: TellerLook
}

/** What the nearer parts of a face do when it turns: they go further than it does. */
const turned = ({ headX, headY, voice }: TellerPose, depth: number, unit: number) => {
  'worklet'
  return {
    x: headX * depth * unit,
    y: (headY * depth * 0.75 + voice * 3) * unit,
  }
}

const Brow = ({ pose, unit, look, side, onLoad }: Part & { side: -1 | 1; onLoad: () => void }) => {
  const { source, x, y, size, middle } = look.brows[side < 0 ? 0 : 1]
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
      <Image source={source} style={fill} onLoad={onLoad} onError={onLoad} />
    </Animated.View>
  )
}

const Eye = ({ pose, unit, look, x }: Part & { x: number }) => {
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
  const { y: middle, radius, shine } = look.eyes
  const [across, down] = radius
  const width = 60 * unit
  const height = 40 * unit
  return (
    <Animated.View style={[{ position: 'absolute', left: x * unit, top: middle * unit }, place]}>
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
            left: (across + shine[0] - 4.6) * unit,
            top: (down + shine[1] - 4.6) * unit,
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

/**
 * The lines of a mouth around its middle, from how it is held. At rest a smile is an arc. A mouth
 * that speaks keeps of it raised corners and some width: its lips are left to the sound, or all
 * the small ones would be the same arc.
 */
const mouthOf = ({ width, open, round, teeth, smile, talk }: TellerPose) => {
  'worklet'
  const arc = 1 - talk
  const joy = Math.max(0, smile) * (1 - round) * talk
  const half = 66 * width * (1 + 0.12 * joy)
  const corner = -(13 * arc + 12 * talk) * smile * (1 - 0.8 * round)
  const middle = corner + (33 * arc + 10 * talk) * smile * (1 - 0.75 * round)
  const bend = half * (0.52 + 0.7 * round + 0.1 * joy)
  // Happy, the upper lip is flatter and the jaw goes lower.
  const above = open * (0.42 + 0.24 * round) * (1 - 0.45 * joy)
  const below = open * (0.8 - 0.1 * round) * (1 + 0.12 * joy)
  const upper = corner + (middle - above - corner) * 1.34
  const lower = corner + (middle + below - corner) * 1.34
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

const Mouth = ({ pose, unit, look }: Part) => {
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
          left: (look.mouth[0] - left) * unit,
          top: (look.mouth[1] - top) * unit,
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
        <APath
          animatedProps={lips}
          stroke={look.lip}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </Svg>
    </Animated.View>
  )
}

const Nose = ({ pose, unit, look, onLoad }: Part & { onLoad: () => void }) => {
  const { source, x, y, size } = look.nose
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
          left: x * unit,
          top: y * unit,
          width: size[0] * unit,
          height: size[1] * unit,
        },
        style,
      ]}
    >
      <Image source={source} style={fill} onLoad={onLoad} onError={onLoad} />
    </Animated.View>
  )
}

/** The storyteller, down to her bust. */
const TellerPortrait = ({
  look,
  pose,
  still,
  size,
  onLoaded,
}: {
  look: TellerLook
  pose: SharedValue<TellerPose>
  /** Someone asked for less movement: her face lives, her head stays. */
  still: boolean
  size: number
  /** All her pictures are there. Her eyes and mouth, which are drawn, would come before them. */
  onLoaded: () => void
}): ReactNode => {
  const missing = useRef(new Set(['body', 'head', 'nose', 'left', 'right']))
  const came = (part: string) => () => {
    if (missing.current.delete(part) && missing.current.size === 0) onLoaded()
  }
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
  const part = { pose, unit, look }
  return (
    <View style={{ width: size, height: size }} pointerEvents="none">
      <Animated.View style={[fill, { transformOrigin: 'bottom' }, breath]}>
        <Image source={look.body} style={fill} onLoad={came('body')} />
      </Animated.View>
      <Animated.View
        style={[fill, { transformOrigin: [look.neck[0] * unit, look.neck[1] * unit, 0] }, head]}
      >
        <Image source={look.head} style={fill} onLoad={came('head')} />
        <Brow side={-1} onLoad={came('left')} {...part} />
        <Brow side={1} onLoad={came('right')} {...part} />
        {look.eyes.x.map(x => (
          <Eye key={x} x={x} {...part} />
        ))}
        <Mouth {...part} />
        <Nose onLoad={came('nose')} {...part} />
      </Animated.View>
    </View>
  )
}

export default TellerPortrait
