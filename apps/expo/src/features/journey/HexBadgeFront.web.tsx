import Animated, { useAnimatedStyle } from 'react-native-reanimated'

import Text from '~common/ui/Text'
import type { CardMotion } from '~features/entity-cards/cardMotion'

import { METAL_COLORS } from './badgeMetals'
import { HexBadge } from './HexBadge'
import type { BadgeMetal, BadgeRank, StepFamilyId } from './steps'

/**
 * The face of a badge on the Web: the still badge, turned under the pointer. The foils of the
 * cards are drawn with Skia on a phone only; here the badge keeps its glare-less face.
 */
export const HexBadgeFront = ({
  family,
  rank,
  width,
  pad,
  motion,
}: {
  family: StepFamilyId
  rank?: BadgeRank
  width: number
  pad: number
  motion: CardMotion
}) => {
  const turn = useAnimatedStyle(() => ({
    transform: [
      { perspective: 900 },
      { rotateY: `${motion.rotateX.get()}deg` },
      { rotateX: `${motion.rotateY.get()}deg` },
    ],
  }))
  return (
    <Animated.View style={[{ padding: pad }, turn]}>
      <HexBadge family={family} rank={rank} size={width} />
    </Animated.View>
  )
}

/** On the Web the back keeps no foil, as the face keeps none. */
export const HexBadgeBackShine = (_props: {
  rank?: BadgeRank
  width: number
  motion: CardMotion
}) => null

/** On the Web the name of a level keeps its metal's colour, without the moving gleam. */
export const FoilRankName = ({
  text,
  metal,
  maxWidth,
  size,
}: {
  text: string
  metal: BadgeMetal
  maxWidth: number
  size: number
  motion: CardMotion
}) => (
  <Text
    className="font-bold text-center"
    style={{ color: METAL_COLORS[metal].light, fontSize: size, maxWidth }}
    numberOfLines={1}
  >
    {text}
  </Text>
)
