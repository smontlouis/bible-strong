import type {
  LocalResourceRef,
  OfflineResourceRegistryEntry,
  OfflineResourceRegistrySnapshot,
} from '../resourceAvailability'
import { needsChapterIntroductionsCopy } from '../chapterIntroductionsOfflineCopy'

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
  entry('chapter-introductions', { kind: 'chapter-introductions' }, status, updateAvailable)
const bible = (status: 'available' | 'missing' = 'available') =>
  entry('bible:LSG', { kind: 'bible', versionId: 'LSG' }, status)

describe("Strobi's chapter introductions offline copy", () => {
  it('follows an installed Bible for whoever sees the assistant', () => {
    expect(needsChapterIntroductionsCopy(snapshot(introductions('missing'), bible()), true)).toBe(
      true
    )
  })

  it('stays away from a reader who does not see the assistant, or has no Bible', () => {
    expect(needsChapterIntroductionsCopy(snapshot(introductions('missing'), bible()), false)).toBe(
      false
    )
    expect(
      needsChapterIntroductionsCopy(snapshot(introductions('missing'), bible('missing')), true)
    ).toBe(false)
  })

  it('follows the catalog once installed, and waits for the catalog to list it', () => {
    expect(needsChapterIntroductionsCopy(snapshot(introductions('available'), bible()), true)).toBe(
      false
    )
    expect(
      needsChapterIntroductionsCopy(snapshot(introductions('available', true), bible()), true)
    ).toBe(true)
    expect(needsChapterIntroductionsCopy(snapshot(bible()), true)).toBe(false)
  })
})
