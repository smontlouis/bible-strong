import { Redirect, useLocalSearchParams } from 'expo-router'
import DoctrineScreen from '~features/confessions/DoctrineScreen'

export default function ConfessionsDoctrineRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  if (!__DEV__ || !id) return <Redirect href="/" />
  return <DoctrineScreen id={id} />
}
