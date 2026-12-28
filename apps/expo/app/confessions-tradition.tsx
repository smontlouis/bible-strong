import { Redirect, useLocalSearchParams } from 'expo-router'
import ConfessionsGate from '~features/confessions/ConfessionsGate'
import TraditionScreen from '~features/confessions/TraditionScreen'

export default function ConfessionsTraditionRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  if (!id) return <Redirect href="/" />
  return (
    <ConfessionsGate>
      <TraditionScreen id={id} />
    </ConfessionsGate>
  )
}
