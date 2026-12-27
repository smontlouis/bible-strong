import { Redirect, useLocalSearchParams } from 'expo-router'
import TraditionScreen from '~features/confessions/TraditionScreen'

export default function ConfessionsTraditionRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  if (!__DEV__ || !id) return <Redirect href="/" />
  return <TraditionScreen id={id} />
}
