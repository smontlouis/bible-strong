import type {
  LocalResourceRef,
  OfflineResourceRegistryEntry,
  OfflineResourceRegistrySnapshot,
} from '../resourceAvailability'
import { holdsBible, needsBookIntroductionsCopy } from '../bookIntroductionsOfflineCopy'

const entry = (
  id: string,
  resource: LocalResourceRef,
  status: 'available' | 'missing' | 'corrupt',
  updateAvailable = false
) =>
  [
    id,
    { id, resource, availability: { status }, updateAvailable } as OfflineResourceRegistryEntry,
  ] as const

const snapshot = (...entries: ReturnType<typeof entry>[]) =>
  ({ resources: new Map(entries) }) as unknown as OfflineResourceRegistrySnapshot

const introductions = (status: 'available' | 'missing' | 'corrupt', updateAvailable = false) =>
  entry('book-introductions', { kind: 'book-introductions' }, status, updateAvailable)

const bible = (versionId: string, status: 'available' | 'missing' = 'available') =>
  entry(`bible:${versionId}`, { kind: 'bible', versionId }, status)
const nave = entry(
  'database:NAVE:fr',
  { kind: 'database', databaseId: 'NAVE', language: 'fr' },
  'available'
)

describe('book introductions offline copy', () => {
  it('follows any installed Bible, whichever version', () => {
    for (const versionId of ['LSG', 'KJV', 'BHS', 'SBLGNT'])
      expect(needsBookIntroductionsCopy(snapshot(introductions('missing'), bible(versionId)))).toBe(
        true
      )
  })

  it('stays away from a device without a Bible', () => {
    expect(needsBookIntroductionsCopy(snapshot(introductions('missing'), nave))).toBe(false)
    expect(
      needsBookIntroductionsCopy(snapshot(introductions('missing'), bible('LSG', 'missing')))
    ).toBe(false)
  })

  it('follows the catalog once installed, and replaces a corrupt copy', () => {
    expect(needsBookIntroductionsCopy(snapshot(introductions('available'), bible('LSG')))).toBe(
      false
    )
    expect(
      needsBookIntroductionsCopy(snapshot(introductions('available', true), bible('LSG')))
    ).toBe(true)
    expect(needsBookIntroductionsCopy(snapshot(introductions('corrupt'), bible('LSG')))).toBe(true)
  })

  it('waits for the catalog to list the introductions', () => {
    expect(needsBookIntroductionsCopy(snapshot(bible('LSG')))).toBe(false)
  })

  it('knows whether a Bible stays on the device', () => {
    expect(holdsBible(snapshot(bible('LSG')))).toBe(true)
    expect(holdsBible(snapshot(bible('LSG', 'missing'), nave))).toBe(false)
  })
})
