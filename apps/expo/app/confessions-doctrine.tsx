import { Redirect, useLocalSearchParams } from 'expo-router'
import { useConfessionsOpen } from '~features/confessions/confessionsAccess'
import DoctrineScreen from '~features/confessions/DoctrineScreen'

export default function ConfessionsDoctrineRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const open = useConfessionsOpen()
  if (!open || !id) return <Redirect href="/" />
  return <DoctrineScreen id={id} />
}
