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
