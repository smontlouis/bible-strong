import Svg, { Path } from 'react-native-svg'

/** Beside what Premium opens. The same in every theme, as on a prize. */
const PremiumStar = ({ size = 20 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1-5.4-3-5.4 3 1.1-6.1-4.5-4.2 6.1-.8z"
      fill="#ffc93c"
      stroke="#e09a12"
      strokeWidth={1.8}
      strokeLinejoin="round"
    />
  </Svg>
)

export default PremiumStar
