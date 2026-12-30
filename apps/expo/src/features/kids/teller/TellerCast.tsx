import { useEffect, useState } from 'react'
import { View } from 'react-native'
import Animated, { cubicBezier, type SharedValue } from 'react-native-reanimated'

import TellerPortrait from './TellerPortrait'
import { TELLERS, type TellerId } from './tellers'
import type { TellerPose } from './useTellerPose'

const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1)
const EASE_IN_OUT = cubicBezier(0.77, 0, 0.175, 1)
/** One goes down, behind the paper, as the other comes up. */
const LEAVES = 260
const COMES = 380

type Common = { pose: SharedValue<TellerPose>; still: boolean; size: number }

const Member = ({
  id,
  wanted,
  shown,
  gone,
  onReady,
  ...common
}: Common & {
  id: TellerId
  wanted: boolean
  shown: boolean
  /** She was there, and leaves. */
  gone: boolean
  onReady: (id: TellerId) => void
}) => {
  const { size, still } = common
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    if (loaded && wanted) onReady(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, wanted])
  return (
    <Animated.View
      style={{
        position: 'absolute',
        opacity: shown ? 1 : 0,
        transform: [{ translateY: shown || still ? 0 : size * (gone ? 0.5 : 0.22) }],
        transitionProperty: ['opacity', 'transform'],
        transitionDuration: gone ? [LEAVES, LEAVES] : [200, COMES],
        // The one before is out of the way first: their hair would mix.
        transitionDelay: gone ? [still ? 0 : 60, 0] : shown && !still ? 90 : 0,
        transitionTimingFunction: [EASE_OUT, gone ? EASE_IN_OUT : EASE_OUT],
      }}
    >
      <TellerPortrait look={TELLERS[id]} onLoaded={() => setLoaded(true)} {...common} />
    </Animated.View>
  )
}

/** The storyteller who was chosen. She takes the place of the one before once she is all there. */
const TellerCast = ({
  teller,
  front,
  onFront,
  ...common
}: Common & {
  teller: TellerId
  front: TellerId | undefined
  onFront: (id: TellerId) => void
}) => {
  const [leaving, setLeaving] = useState<TellerId>()
  useEffect(() => {
    if (!leaving) return
    const timer = setTimeout(() => setLeaving(undefined), LEAVES + 80)
    return () => clearTimeout(timer)
  }, [leaving, front])
  const cast = [...new Set([leaving, front, teller])].filter(id => id !== undefined)
  return (
    <View style={{ width: common.size, height: common.size }} pointerEvents="none">
      {cast.map(id => (
        <Member
          key={id}
          id={id}
          wanted={id === teller}
          shown={id === front}
          gone={id === leaving && id !== front}
          onReady={next => {
            if (next === front) return
            setLeaving(front)
            onFront(next)
          }}
          {...common}
        />
      ))}
    </View>
  )
}

export default TellerCast
