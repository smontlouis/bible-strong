import { Redirect } from 'expo-router'
import { useConfessionsOpen } from '~features/confessions/confessionsAccess'
import ConfessionsHomeScreen from '~features/confessions/ConfessionsHomeScreen'

/** The Confessions section, closed to readers while its content is reviewed (ADR-0130). */
export default function ConfessionsRoute() {
  const open = useConfessionsOpen()
  if (!open) return <Redirect href="/" />
  return <ConfessionsHomeScreen />
}
