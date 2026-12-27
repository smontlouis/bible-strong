import { useEffect, useState } from 'react'
import { Dimensions, type ScaledSize } from 'react-native'

export const MAX_WIDTH = 700

export default function useDimensions() {
  // Read on mount, not at import: the window changes size while the app runs (an iPhone Duo
  // folding or unfolding, iPad Split View, rotation).
  const [dimensions, setDimensions] = useState(() => ({
    window: Dimensions.get('window'),
    screen: Dimensions.get('screen'),
  }))

  useEffect(() => {
    const onChange = ({ window, screen }: { window: ScaledSize; screen: ScaledSize }) => {
      setDimensions({ window, screen })
    }

    const event = Dimensions.addEventListener('change', onChange)

    return () => event.remove()
  }, [])

  return dimensions
}
