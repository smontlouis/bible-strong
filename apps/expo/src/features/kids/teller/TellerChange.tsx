// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { Image } from 'expo-image'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, Pressable, View } from 'react-native'
import Animated, { cubicBezier } from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'

import { KIDS } from '../kidsTheme'
import { ROUND_BUTTON, roundBox } from '../KidsUi'
import { nextTeller, TELLERS, type TellerId } from './tellers'

const RIM = 3
const FACE = ROUND_BUTTON - 2 * RIM
const BADGE = 19

const appears = {
  animationName: {
    from: { opacity: 0, transform: [{ scale: 0.7 }] },
    to: { opacity: 1, transform: [{ scale: 1 }] },
  },
  animationDuration: 240,
  animationTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
}

/** The face of the next storyteller: touched, she takes over. */
const TellerChange = ({
  teller,
  waiting,
  onChange,
}: {
  teller: TellerId
  /** The one who was chosen is on her way. */
  waiting: boolean
  onChange: (next: TellerId) => void
}) => {
  const { t } = useTranslation()
  const next = nextTeller(teller)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('kids.teller.change')}
      onPress={() => onChange(next)}
      hitSlop={6}
      style={({ pressed }) => [
        roundBox(ROUND_BUTTON),
        { transform: [{ scale: pressed ? 0.93 : 1 }] },
      ]}
    >
      <Animated.View key={next} style={appears}>
        <Image
          source={TELLERS[next].small}
          accessible={false}
          style={{ width: FACE, height: FACE, borderRadius: FACE / 2 }}
        />
      </Animated.View>
      <View
        style={{
          position: 'absolute',
          right: -4,
          bottom: -3,
          width: BADGE,
          height: BADGE,
          borderRadius: BADGE / 2,
          borderWidth: 2,
          borderColor: KIDS.paper,
          backgroundColor: KIDS.orange,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {waiting ? (
          <ActivityIndicator
            size="small"
            color={KIDS.white}
            style={{ transform: [{ scale: 0.55 }] }}
          />
        ) : (
          <Svg width={11} height={11} viewBox="0 0 24 24" fill="none">
            <Path
              d="M20 12a8 8 0 1 1-2.6-5.9M20 2.5v5h-5"
              stroke={KIDS.white}
              strokeWidth={4}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        )}
      </View>
    </Pressable>
  )
}

export default TellerChange
