import { useEffect, useState } from 'react'
import { Dimensions } from 'react-native'

import useDimensions, { MAX_WIDTH } from './useDimensions'

export interface Orientation {
  portrait: boolean
  landscape: boolean
  tablet: boolean
  maxWidth: number
}

interface ScreenDimensions {
  width: number
  height: number
}

const isOrientationPortrait = ({ width, height }: ScreenDimensions): boolean => height >= width
const isOrientationLandscape = ({ width, height }: ScreenDimensions): boolean => width >= height

const useDeviceOrientation = (): Orientation => {
  const dimensions = useDimensions()

  const [orientation, setOrientation] = useState(() => ({
    portrait: isOrientationPortrait(dimensions.screen),
    landscape: isOrientationLandscape(dimensions.screen),
    tablet:
      Math.round((dimensions.screen.width / dimensions.screen.height) * 100) / 100 === 1.33 &&
      isOrientationLandscape(dimensions.screen),
    maxWidth: MAX_WIDTH,
  }))

  useEffect(() => {
    // The screen itself can change: an iPhone Duo moves the app between its outer and inner
    // displays as it folds and unfolds.
    const onChange = ({ screen }: { screen: ScreenDimensions }): void => {
      setOrientation({
        portrait: isOrientationPortrait(screen),
        landscape: isOrientationLandscape(screen),
        tablet:
          Math.round((screen.width / screen.height) * 100) / 100 === 1.33 &&
          isOrientationLandscape(screen),
        maxWidth: MAX_WIDTH,
      })
    }

    const event = Dimensions.addEventListener('change', onChange)

    return () => {
      event.remove()
    }
  }, [])

  return orientation
}

export default useDeviceOrientation
