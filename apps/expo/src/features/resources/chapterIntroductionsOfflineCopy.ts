import type { OfflineResourceRegistrySnapshot } from './resourceAvailability'
import { holdsBible } from './bookIntroductionsOfflineCopy'

/**
 * Strobi's chapter introductions are kept on the device like the Book introductions: they follow
 * any installed Bible, with no Download row (ADR-0122). Only a reader who sees the assistant gets
 * them, since only that reader is offered them; an installed copy is read even online, so it
 * follows the catalog too.
 */
export const needsChapterIntroductionsCopy = (
  snapshot: OfflineResourceRegistrySnapshot,
  assistantShown: boolean
) => {
  const introductions = snapshot.resources.get('chapter-introductions')
  if (!introductions || !assistantShown) return false
  return (
    (introductions.availability.status !== 'available' || introductions.updateAvailable) &&
    holdsBible(snapshot)
  )
}
