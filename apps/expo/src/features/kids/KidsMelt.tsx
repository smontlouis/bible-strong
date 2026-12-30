import MaskedView from '@react-native-masked-view/masked-view'
import { LinearGradient } from 'expo-linear-gradient'
import type { ReactNode } from 'react'
import { View } from 'react-native'

export type KidsMeltProps = {
  /** How far each edge of the painting melts. */
  melt: number
  /** The width of the whole painting. */
  painting: number
  /** Where this piece of it stands, from its left edge. */
  left?: number
  width: number
  height: number
  /** Only its foot melts. */
  foot?: boolean
  children: ReactNode
}

/** A piece of the painting that melts, near the left and right edges or at its foot, into what lies behind it. */
const KidsMelt = ({ melt, painting, left = 0, width, height, foot, children }: KidsMeltProps) => (
  <MaskedView
    pointerEvents="none"
    style={{ width, height }}
    maskElement={
      <View style={{ width, height, overflow: 'hidden' }}>
        {foot ? (
          <LinearGradient
            colors={['#000', '#000', 'transparent']}
            locations={[0, 1 - melt / height, 1]}
            style={{ flex: 1 }}
          />
        ) : (
          <LinearGradient
            colors={['transparent', '#000', '#000', 'transparent']}
            locations={[0, melt / painting, 1 - melt / painting, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ position: 'absolute', left: -left, top: 0, bottom: 0, width: painting }}
          />
        )}
      </View>
    }
  >
    {children}
  </MaskedView>
)

export default KidsMelt
