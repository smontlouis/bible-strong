import { Redirect, useLocalSearchParams } from 'expo-router'
import { useConfessionsOpen } from '~features/confessions/confessionsAccess'
import DebateScreen from '~features/confessions/DebateScreen'

export default function ConfessionsDebateRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const open = useConfessionsOpen()
  if (!open || !id) return <Redirect href="/" />
  return <DebateScreen id={id} />
}
