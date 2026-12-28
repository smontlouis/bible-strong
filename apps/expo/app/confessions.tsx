import ConfessionsGate from '~features/confessions/ConfessionsGate'
import ConfessionsHomeScreen from '~features/confessions/ConfessionsHomeScreen'

/** The Confessions section, closed to readers while its content is reviewed (ADR-0130). */
export default function ConfessionsRoute() {
  return (
    <ConfessionsGate>
      <ConfessionsHomeScreen />
    </ConfessionsGate>
  )
}
