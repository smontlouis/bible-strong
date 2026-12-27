import type { ComponentProps } from 'react'
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollViewProps } from 'react-native'
import { useAnimatedScrollHandler } from 'react-native-reanimated'
import Transition from 'react-native-screen-transitions'
import { scheduleOnRN } from 'react-native-worklets'

/**
 * What a FlashList of the section scrolls in: at its top, a finger pulling down closes the page.
 * The page listens to the scroll away from React, so the list is told from there.
 */
const KidsListScroll = ({
  onScroll,
  ...props
}: ScrollViewProps & Pick<ComponentProps<typeof Transition.ScrollView>, 'ref'>) => {
  const tell = (nativeEvent: Pick<NativeScrollEvent, 'contentOffset' | 'contentSize'>) =>
    onScroll?.({ nativeEvent } as NativeSyntheticEvent<NativeScrollEvent>)
  const handler = useAnimatedScrollHandler(
    ({ contentOffset, contentSize, layoutMeasurement, zoomScale, contentInset }) => {
      scheduleOnRN(tell, { contentOffset, contentSize, layoutMeasurement, zoomScale, contentInset })
    }
  )
  return <Transition.ScrollView {...props} onScroll={handler} />
}

export default KidsListScroll
