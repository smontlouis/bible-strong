import ConfessionsGate from '~features/confessions/ConfessionsGate'
import ConfessionsHomeScreen from '~features/confessions/ConfessionsHomeScreen'

/** « Une foi, des traditions » (ADR-0130). */
export default function ConfessionsRoute() {
  return (
    <ConfessionsGate>
      <ConfessionsHomeScreen />
    </ConfessionsGate>
  )
}
