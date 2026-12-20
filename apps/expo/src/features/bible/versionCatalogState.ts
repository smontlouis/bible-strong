import atomWithAsyncStorage from '~helpers/atomWithAsyncStorage'
import type { BibleVersionAvailability } from './versionCatalog'

const BIBLE_VERSION_AVAILABILITIES: BibleVersionAvailability[] = ['all', 'downloaded']

export const migrateBibleVersionAvailability = (value: unknown): BibleVersionAvailability =>
  BIBLE_VERSION_AVAILABILITIES.includes(value as BibleVersionAvailability)
    ? (value as BibleVersionAvailability)
    : 'all'

// Device-local on purpose: downloads differ per device.
export const bibleVersionAvailabilityAtom = atomWithAsyncStorage<BibleVersionAvailability>(
  'bibleVersionAvailability.v1',
  'all',
  { migrate: migrateBibleVersionAvailability }
)
