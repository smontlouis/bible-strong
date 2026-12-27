import { Redirect, useLocalSearchParams } from 'expo-router'
import TraditionAboutScreen from '~features/confessions/TraditionAboutScreen'

export default function ConfessionsTraditionAboutRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  if (!__DEV__ || !id) return <Redirect href="/" />
  return <TraditionAboutScreen id={id} />
}
