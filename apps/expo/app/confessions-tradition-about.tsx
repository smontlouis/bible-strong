import { Redirect, useLocalSearchParams } from 'expo-router'
import ConfessionsGate from '~features/confessions/ConfessionsGate'
import TraditionAboutScreen from '~features/confessions/TraditionAboutScreen'

export default function ConfessionsTraditionAboutRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  if (!id) return <Redirect href="/" />
  return (
    <ConfessionsGate>
      <TraditionAboutScreen id={id} />
    </ConfessionsGate>
  )
}
