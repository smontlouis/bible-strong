import type { ReactNode } from 'react'
import { useState } from 'react'
import { View } from 'react-native'

/**
 * A full page measured, and turned a quarter when asked: a book opens in landscape while the
 * phone's own rotation stays locked. Children get the width and height they really have.
 */
const KidsStage = ({
  turned,
  children,
  pointerEvents,
}: {
  turned: boolean
  children: (size: { width: number; height: number }) => ReactNode
  pointerEvents?: 'box-none' | 'auto'
}) => {
  const [box, setBox] = useState({ width: 0, height: 0 })
  const width = turned ? box.height : box.width
  const height = turned ? box.width : box.height
  return (
    <View
      pointerEvents={pointerEvents}
      style={{ flex: 1, overflow: 'hidden' }}
      onLayout={({ nativeEvent: { layout } }) =>
        setBox({ width: layout.width, height: layout.height })
      }
    >
      {box.width > 0 && (
        <View
          pointerEvents={pointerEvents}
          style={{
            position: 'absolute',
            width,
            height,
            left: (box.width - width) / 2,
            top: (box.height - height) / 2,
            transform: turned ? [{ rotate: '90deg' }] : [],
          }}
        >
          {children({ width, height })}
        </View>
      )}
    </View>
  )
}

export default KidsStage
