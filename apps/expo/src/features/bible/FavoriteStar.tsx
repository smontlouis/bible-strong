import Svg, { Path } from 'react-native-svg'
import { useTheme } from '~themes/ThemeProvider'

/** The mark of a favourite version: a full star, or its outline while it is not one. */
const FavoriteStar = ({ size, filled = true }: { size: number; filled?: boolean }) => {
  const theme = useTheme()
  const color = filled ? theme.colors.secondary : theme.colors.tertiary

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
        fill={filled ? color : 'none'}
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default FavoriteStar
