import { View } from 'react-native'

import { KIDS } from './kidsTheme'
import { KidsText } from './KidsUi'

/** The four letters that dance after the name of the app, each with its colour, tilt and lift, as
 * a share of the name's size. */
const KIDS_LETTERS = [
  { letter: 'K', color: KIDS.orange, tilt: '-7deg', lift: 0 },
  { letter: 'i', color: KIDS.blue, tilt: '4deg', lift: -0.13 },
  { letter: 'd', color: '#5a7f22', tilt: '-4deg', lift: 0.04 },
  { letter: 's', color: '#7d4a86', tilt: '8deg', lift: -0.09 },
]

/** The section's name: on one line, or with its coloured letters large under the app's name. */
const KidsLogo = ({ size, stacked = false }: { size: number; stacked?: boolean }) => (
  <View className={stacked ? 'items-center' : 'flex-row items-center'}>
    <KidsText
      face="heavy"
      size={size}
      maxFontSizeMultiplier={1}
      style={stacked ? undefined : { marginRight: size * 0.34 }}
    >
      Bible Strong
    </KidsText>
    <View className="flex-row items-center" style={stacked && { marginTop: -size * 0.3 }}>
      {KIDS_LETTERS.map(({ letter, color, tilt, lift }) => (
        <KidsText
          key={letter}
          face="heavy"
          size={size * (stacked ? 2 : 1.45)}
          color={color}
          maxFontSizeMultiplier={1}
          style={{ transform: [{ translateY: lift * size }, { rotate: tilt }] }}
        >
          {letter}
        </KidsText>
      ))}
    </View>
  </View>
)

export default KidsLogo
