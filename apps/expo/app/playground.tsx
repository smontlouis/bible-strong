import { Redirect } from 'expo-router'

import PlaygroundScreen from '~features/playground/PlaygroundScreen'
import { useDevToolsEnabled } from '~helpers/devToolsAccess'

const PlaygroundRoute = () => {
  if (!useDevToolsEnabled()) return <Redirect href="/" />

  return <PlaygroundScreen />
}

export default PlaygroundRoute
