import { Redirect, useLocalSearchParams } from 'expo-router'
import DebateScreen from '~features/confessions/DebateScreen'

export default function ConfessionsDebateRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  if (!__DEV__ || !id) return <Redirect href="/" />
  return <DebateScreen id={id} />
}
