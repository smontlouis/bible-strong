import { Image } from 'expo-image'
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Stop } from 'react-native-svg'

import Box from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'

import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'

import { METAL_COLORS } from './badgeMetals'
import { paintedBadge } from './paintedBadges'
import type { BadgeRank, StepFamilyId } from './steps'
import type { LampStatus } from './streak'

/**
 * The lamp of the series (Ps 119:105): an oil lamp whose flame is lit once today is done, drawn
 * in outline while it waits, and grey once out. Never red.
 */
export const LampIcon = ({ status, size = 24 }: { status: LampStatus; size?: number }) => {
  const theme = useTheme()
  const { primary, grey } = theme.colors
  const body = status === 'out' ? grey : primary
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {status !== 'out' && (
        <Path
          d="M12 2.5c1.7 2.1 2.6 3.6 2.6 4.9A2.6 2.6 0 0 1 12 10a2.6 2.6 0 0 1-2.6-2.6c0-1.3.9-2.8 2.6-4.9z"
          fill={status === 'lit' ? primary : 'none'}
          stroke={primary}
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
      )}
      <Path
        d="M4.5 13.5h15l-1.7 3.4a3 3 0 0 1-2.7 1.6H8.9a3 3 0 0 1-2.7-1.6z"
        fill={status === 'lit' ? (colorWithOpacity(primary, 0.18) ?? 'none') : 'none'}
        stroke={body}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <Path
        d="M19.5 13.5l2-2M12 10.6v2.9M9 21h6"
        stroke={body}
        strokeWidth={1.6}
        strokeLinecap="round"
      />
    </Svg>
  )
}

/** An oil reserve (Mt 25:4): a vial, full or waiting to be earned. */
export const OilVialIcon = ({ full, size = 26 }: { full: boolean; size?: number }) => {
  const theme = useTheme()
  const { primary, grey } = theme.colors
  return (
    <Svg width={(size * 22) / 26} height={size} viewBox="0 0 22 26" fill="none">
      {full && <Path d="M4.6 14h12.8v8a2 2 0 0 1-2 2H6.6a2 2 0 0 1-2-2z" fill={primary} />}
      <Path
        d="M8 2h6v4l4 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V11l4-5z"
        stroke={full ? primary : (colorWithOpacity(grey, 0.5) ?? grey)}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    </Svg>
  )
}

const LAMP_PATHS = [
  'M12 2.5c1.7 2.1 2.6 3.6 2.6 4.9A2.6 2.6 0 0 1 12 10a2.6 2.6 0 0 1-2.6-2.6c0-1.3.9-2.8 2.6-4.9z',
  'M4.5 13.5h15l-1.7 3.4a3 3 0 0 1-2.7 1.6H8.9a3 3 0 0 1-2.7-1.6z',
  'M19.5 13.5l2-2M12 10.6v2.9M9 21h6',
]

/** The symbol struck on each family's badge. */
const FAMILY_GLYPHS: Record<Exclude<StepFamilyId, 'persevere'>, string> = {
  read: 'book-open',
  keep: 'bookmark',
  build: 'feather',
  deepen: 'search',
  meditate: 'sun',
  meet: 'users',
}

const Glyph = ({ family, size, color }: { family: StepFamilyId; size: number; color: string }) =>
  family === 'persevere' ? (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {LAMP_PATHS.map(d => (
        <Path
          key={d}
          d={d}
          stroke={color}
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  ) : (
    <FeatherIcon
      name={FAMILY_GLYPHS[family] as 'book-open'}
      size={size}
      color={color}
      style={{ lineHeight: size }}
    />
  )

/**
 * The laurel round a crowned badge: two branches rising from its foot along both sides, open at
 * the top, with leaves in pairs on either side of the stem.
 */
const LAUREL_RADIUS = 43
const polar = (degrees: number, radius: number) => {
  const angle = (degrees * Math.PI) / 180
  return { x: 50 + radius * Math.cos(angle), y: 48 + radius * Math.sin(angle) }
}
const LAUREL_STEMS = [-1, 1].map(side => {
  const from = polar(90 + side * 24, LAUREL_RADIUS)
  const to = polar(90 + side * 140, LAUREL_RADIUS)
  return `M${from.x} ${from.y}A${LAUREL_RADIUS} ${LAUREL_RADIUS} 0 0 ${side === 1 ? 1 : 0} ${to.x} ${to.y}`
})
const LAUREL = [-1, 1].flatMap(side =>
  Array.from({ length: 6 }, (_, index) =>
    [-1, 1].map(face => {
      const degrees = 90 + side * (34 + index * 21)
      const { x, y } = polar(degrees, LAUREL_RADIUS + face * 3.4)
      // Along the branch, its tip turned up and away from the stem.
      const rotate = degrees + side * 90 - side * face * 32
      return { key: `${side}-${index}-${face}`, cx: x, cy: y, rotate }
    })
  ).flat()
)

/**
 * A family's badge: a medal struck with its symbol, whose metal says the rank (bronze, silver,
 * gold, then the crown with its laurel) and whose stripes count the tiers earned in that metal.
 * Before its first tier the medal is grey, ringed by the way to that tier.
 */
export const StepBadge = ({
  family,
  rank,
  progress = 0,
  size = 72,
}: {
  family: StepFamilyId
  rank?: BadgeRank
  /** Locked badges only: how far the first tier is, from 0 to 1. */
  progress?: number
  size?: number
}) => {
  const theme = useTheme()
  const height = (size * 112) / 100
  const glyph = size * 0.3
  if (!rank) {
    const faint = colorWithOpacity(theme.colors.default, 0.07) ?? theme.colors.border
    const ink = colorWithOpacity(theme.colors.default, 0.3) ?? theme.colors.grey
    const circumference = 2 * Math.PI * 44
    return (
      <Box style={{ width: size, height }}>
        <Svg width={size} height={height} viewBox="0 0 100 112">
          <Circle cx={50} cy={48} r={44} stroke={faint} strokeWidth={4} fill="none" />
          {progress > 0 && (
            <Circle
              cx={50}
              cy={48}
              r={44}
              stroke={theme.colors.primary}
              strokeWidth={4}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${circumference * Math.min(progress, 1)} ${circumference}`}
              transform="rotate(-90 50 48)"
            />
          )}
          <Circle cx={50} cy={48} r={36} fill={faint} />
        </Svg>
        <Box
          className="absolute items-center justify-center"
          style={{ left: 0, right: 0, top: (size * 48) / 100 - glyph / 2, height: glyph }}
        >
          <Glyph family={family} size={glyph} color={ink} />
        </Box>
      </Box>
    )
  }
  const metal = METAL_COLORS[rank.metal]
  const crowned = rank.metal === 'crown'
  const outer = crowned ? 34 : 40
  const inner = outer - 8
  const ring = `badge-ring-${rank.metal}`
  const face = `badge-face-${rank.metal}`
  const pipWidth = 9
  const pipGap = 4
  const pipsWidth = rank.pips * pipWidth + (rank.pips - 1) * pipGap
  const pipPaths = Array.from({ length: crowned ? 0 : rank.pips }, (_, index) => {
    const x = 50 - pipsWidth / 2 + index * (pipWidth + pipGap)
    return (
      <Path
        key={index}
        d={`M${x} 99l${pipWidth / 2} 5l${pipWidth / 2} -5`}
        stroke={index < rank.pip ? metal.dark : (colorWithOpacity(metal.dark, 0.25) ?? metal.dark)}
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    )
  })
  const painted = paintedBadge(family, rank.metal)
  if (painted) {
    // The painted medal fills the place of the drawn one; the stripes stay drawn beneath it.
    const medal = size * 0.88
    return (
      <Box style={{ width: size, height }}>
        <Image
          source={painted}
          style={{
            position: 'absolute',
            left: (size - medal) / 2,
            top: size * 0.04,
            width: medal,
            height: medal,
          }}
          contentFit="contain"
          accessibilityIgnoresInvertColors
        />
        <Svg width={size} height={height} viewBox="0 0 100 112">
          {pipPaths}
        </Svg>
      </Box>
    )
  }
  return (
    <Box style={{ width: size, height }}>
      <Svg width={size} height={height} viewBox="0 0 100 112">
        <Defs>
          <LinearGradient id={ring} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={metal.light} />
            <Stop offset="0.55" stopColor={metal.mid} />
            <Stop offset="1" stopColor={metal.dark} />
          </LinearGradient>
          <LinearGradient id={face} x1="1" y1="1" x2="0" y2="0">
            <Stop offset="0" stopColor={metal.light} />
            <Stop offset="1" stopColor={metal.mid} />
          </LinearGradient>
        </Defs>
        {crowned &&
          LAUREL_STEMS.map(d => (
            <Path key={d} d={d} stroke={metal.dark} strokeWidth={1.6} fill="none" />
          ))}
        {crowned &&
          LAUREL.map(leaf => (
            <Ellipse
              key={leaf.key}
              cx={leaf.cx}
              cy={leaf.cy}
              rx={4.6}
              ry={2.1}
              fill={metal.dark}
              transform={`rotate(${leaf.rotate} ${leaf.cx} ${leaf.cy})`}
            />
          ))}
        <Circle cx={50} cy={48} r={outer} fill={`url(#${ring})`} />
        <Circle
          cx={50}
          cy={48}
          r={inner}
          fill={`url(#${face})`}
          stroke={metal.dark}
          strokeOpacity={0.45}
          strokeWidth={1.2}
        />
        {pipPaths}
      </Svg>
      <Box
        className="absolute items-center justify-center"
        style={{ left: 0, right: 0, top: (size * 48) / 100 - glyph / 2, height: glyph }}
      >
        <Glyph family={family} size={glyph} color={metal.ink} />
      </Box>
    </Box>
  )
}
