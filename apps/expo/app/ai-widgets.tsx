import { Redirect } from 'expo-router'
import WidgetsPlayground from '~features/study-assistant/playground/WidgetsPlayground'
import { useDevToolsEnabled } from '~helpers/devToolsAccess'
export default function AIWidgetsRoute() {
  if (!useDevToolsEnabled()) return <Redirect href="/" />
  return <WidgetsPlayground />
}
