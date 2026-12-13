import Animated, { useAnimatedStyle } from 'react-native-reanimated'

import type { CardMotion } from '~features/entity-cards/cardMotion'

import { HexBadge } from './HexBadge'
import type { BadgeRank, StepFamilyId } from './steps'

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
