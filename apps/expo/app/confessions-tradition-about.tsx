import { Redirect, useLocalSearchParams } from 'expo-router'
import { useConfessionsOpen } from '~features/confessions/confessionsAccess'
import TraditionAboutScreen from '~features/confessions/TraditionAboutScreen'

export default function ConfessionsTraditionAboutRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const open = useConfessionsOpen()
  if (!open || !id) return <Redirect href="/" />
  return <TraditionAboutScreen id={id} />
}
