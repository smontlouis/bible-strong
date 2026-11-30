import type { OfflineResourceRegistrySnapshot } from './resourceAvailability'

/** A Bible the reader can open without a network: its books are introduced (ADR-0121). */
export const holdsBible = (snapshot: OfflineResourceRegistrySnapshot) =>
  [...snapshot.resources.values()].some(
    entry => entry.availability.status === 'available' && entry.resource.kind === 'bible'
  )

/**
 * The introductions have no Download row: they follow any installed Bible, whichever version, and
 * an installed copy is read even online, so it has to follow the catalog too.
 */
export const needsBookIntroductionsCopy = (snapshot: OfflineResourceRegistrySnapshot) => {
  const introductions = snapshot.resources.get('book-introductions')
  if (!introductions) return false
  return (
    (introductions.availability.status !== 'available' || introductions.updateAvailable) &&
    holdsBible(snapshot)
  )
}
