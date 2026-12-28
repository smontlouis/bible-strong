import { Redirect, useLocalSearchParams } from 'expo-router'
import ConfessionsGate from '~features/confessions/ConfessionsGate'
import DoctrineScreen from '~features/confessions/DoctrineScreen'

export default function ConfessionsDoctrineRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  if (!id) return <Redirect href="/" />
  return (
    <ConfessionsGate>
      <DoctrineScreen id={id} />
    </ConfessionsGate>
  )
}
