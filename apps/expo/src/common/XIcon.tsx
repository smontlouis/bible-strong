import { Platform } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { useTheme } from '~themes/ThemeProvider'

// react-native-svg hands its props to the <svg> on web, where `accessible` is not an attribute.
const hidden = Platform.OS === 'web' ? { 'aria-hidden': true as const } : { accessible: false }

/**
 * The X (formerly Twitter) logo, filled. Feather only has the old bird. `color` is a theme
 * colour name, as for `FeatherIcon`, or a raw colour.
 */
const XIcon = ({ size = 16, color = 'default' }: { size?: number; color?: string }) => {
  const theme = useTheme()
  const fill = theme.colors[color as keyof typeof theme.colors] || color
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" {...hidden}>
      <Path
        fill={fill}
        d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
      />
    </Svg>
  )
}

export default XIcon
