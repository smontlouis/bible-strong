import Animated, { cubicBezier } from 'react-native-reanimated'
import Svg, { Circle, Path } from 'react-native-svg'

import { KIDS } from '../kidsTheme'

const icons = {
  back: { full: 'M17 7.5v9L10 12z', line: 'M6.5 7v10' },
  next: { full: 'M7 7.5v9l7-4.5z', line: 'M17.5 7v10' },
  sound: {
    full: 'M4 10v4h3l4.5 3.8V6.2L7 10z',
    line: 'M15.5 9.5a4 4 0 0 1 0 5M18.3 6.8a8 8 0 0 1 0 10.4',
  },
  voice: {
    full: 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0z',
    line: 'M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3',
  },
  background: { full: '', line: 'M9.5 17V6l9-2v11' },
} as const

/** The player's own marks, full and with rounded corners. */
export const PlayerIcon = ({
  name,
  size,
  color = KIDS.ink,
}: {
  name: keyof typeof icons
  size: number
  color?: string
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {!!icons[name].full && (
      <Path
        d={icons[name].full}
        fill={color}
        stroke={color}
        strokeWidth={2.8}
        strokeLinejoin="round"
      />
    )}
    <Path
      d={icons[name].line}
      stroke={color}
      strokeWidth={2.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {name === 'background' && (
      <>
        <Circle cx={7} cy={17} r={3.4} fill={color} />
        <Circle cx={16} cy={15} r={3.4} fill={color} />
      </>
    )}
  </Svg>
)

/** Struck out when its sound is off: the line is drawn from corner to corner. */
export const StruckIcon = ({
  name,
  size,
  off,
  still,
}: {
  name: keyof typeof icons
  size: number
  off: boolean
  still: boolean
}) => {
  const bar = (width: number, color: string) => (
    <Animated.View
      style={{
        position: 'absolute',
        left: (size - width) / 2,
        top: -size * 0.08,
        width,
        height: size * 1.16,
        borderRadius: width / 2,
        backgroundColor: color,
        opacity: off ? 1 : 0,
        transform: [{ rotate: '-45deg' }, { scaleY: off || still ? 1 : 0 }],
        transitionProperty: ['transform', 'opacity'],
        transitionDuration: still ? [0, 160] : [200, 80],
        transitionTimingFunction: cubicBezier(0.77, 0, 0.175, 1),
      }}
    />
  )
  return (
    <Animated.View style={{ width: size, height: size }}>
      <PlayerIcon name={name} size={size} />
      {bar(8, KIDS.cream)}
      {bar(3, KIDS.ink)}
    </Animated.View>
  )
}
