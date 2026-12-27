import type { ScreenStyleInterpolator } from 'react-native-screen-transitions'
import { growFrom, growSpec } from '~navigation/growTransition'

/** The card of a day on the home, which the day's stories grow out of and go back into. */
export const dayBoundary = (collectionId: string, date: string) => `day-${collectionId}-${date}`

const grow: ScreenStyleInterpolator = props => {
  'worklet'
  const params = props.active.route.params as { collectionId?: string; date?: string } | undefined
  return params?.date
    ? growFrom(props, `day-${params.collectionId}-${params.date}`, '#000000')
    : null
}

/** For the root stack, native: `enableTransitions` leaves its other pages to the system. */
export const dailyStoryOptions = {
  enableTransitions: true,
  screenStyleInterpolator: grow,
  transitionSpec: growSpec,
  gestureEnabled: true,
  gestureDirection: 'vertical',
} as const
