import Svg, { Path } from 'react-native-svg'

import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'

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

/**
 * The cairn of a family of steps (Jos 4): one stone per tier, the widest at the bottom, the stones
 * laid in the accent, the last one full, those to come barely drawn.
 */
export const Cairn = ({
  total,
  laid,
  width = 44,
  stoneHeight = 7,
  gap = 2,
}: {
  total: number
  laid: number
  width?: number
  stoneHeight?: number
  gap?: number
}) => {
  const theme = useTheme()
  const { primary, default: ink } = theme.colors
  const height = total * stoneHeight + (total - 1) * gap
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      {Array.from({ length: total }, (_, index) => {
        const stoneWidth = width * (1 - index * (0.62 / Math.max(total - 1, 1)))
        const x = (width - stoneWidth) / 2
        const y = height - (index + 1) * stoneHeight - index * gap
        const r = stoneHeight / 2
        const fill =
          index < laid
            ? index === laid - 1
              ? primary
              : (colorWithOpacity(primary, 0.55) ?? primary)
            : (colorWithOpacity(ink, 0.08) ?? ink)
        return (
          <Path
            key={index}
            d={`M${x + r} ${y}h${stoneWidth - 2 * r}a${r} ${r} 0 0 1 0 ${stoneHeight}h${-(stoneWidth - 2 * r)}a${r} ${r} 0 0 1 0 ${-stoneHeight}z`}
            fill={fill}
          />
        )
      })}
    </Svg>
  )
}
