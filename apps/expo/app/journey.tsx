import { Redirect } from 'expo-router'

import JourneyScreen from '~features/journey/JourneyScreen'

/** « Mon parcours », a prototype reached only in development builds. */
const JourneyRoute = () => {
  if (!__DEV__) return <Redirect href="/" />

  return <JourneyScreen />
}

export default JourneyRoute
