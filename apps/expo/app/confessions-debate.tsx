import { Redirect, useLocalSearchParams } from 'expo-router'
import ConfessionsGate from '~features/confessions/ConfessionsGate'
import DebateScreen from '~features/confessions/DebateScreen'

export default function ConfessionsDebateRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  if (!id) return <Redirect href="/" />
  return (
    <ConfessionsGate>
      <DebateScreen id={id} />
    </ConfessionsGate>
  )
}
