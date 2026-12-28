import { Redirect, useLocalSearchParams } from 'expo-router'
import { useConfessionsOpen } from '~features/confessions/confessionsAccess'
import TraditionScreen from '~features/confessions/TraditionScreen'

export default function ConfessionsTraditionRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const open = useConfessionsOpen()
  if (!open || !id) return <Redirect href="/" />
  return <TraditionScreen id={id} />
}
