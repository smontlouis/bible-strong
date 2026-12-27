import { Redirect } from 'expo-router'
import ConfessionsHomeScreen from '~features/confessions/ConfessionsHomeScreen'

/** The Confessions section, in development builds only while its content is reviewed. */
export default function ConfessionsRoute() {
  if (!__DEV__) return <Redirect href="/" />
  return <ConfessionsHomeScreen />
}
