import MaskedView from '@react-native-masked-view/masked-view'
import { LinearGradient } from 'expo-linear-gradient'
import type { ReactNode } from 'react'
import { StyleSheet } from 'react-native'

export type KidsMeltProps = {
  /** How far each edge melts. */
  size: number
  width: number
  height: number
  style: { position: 'absolute'; left: number; top: number }
  children: ReactNode
}

/** A picture whose left and right edges melt into what lies behind it. */
const KidsMelt = ({ size, width, height, style, children }: KidsMeltProps) => (
  <MaskedView
    pointerEvents="none"
    style={[style, { width, height }]}
    maskElement={
      <LinearGradient
        colors={['transparent', '#000', '#000', 'transparent']}
        locations={[0, size / width, 1 - size / width, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
    }
  >
    {children}
  </MaskedView>
)

export default KidsMelt
