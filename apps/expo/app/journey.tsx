import { Redirect } from 'expo-router'

import JourneyScreen from '~features/journey/JourneyScreen'
import { useJourneyPrototypeEnabled } from '~features/journey/useJourney'

/**
 * « Mon parcours »: open to the readers Remote Config lets in (ADR-0128), as its entries on the
 * home are, and to the prototype of a development build.
 */
const JourneyRoute = () => {
  const enabled = useJourneyPrototypeEnabled()
  if (!enabled) return <Redirect href="/" />

  return <JourneyScreen />
}

export default JourneyRoute
