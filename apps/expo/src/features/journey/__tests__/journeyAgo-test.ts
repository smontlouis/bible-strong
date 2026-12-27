import type { TFunction } from 'i18next'

import { formatJourneyAgo } from '../journeyFormat'

// The references of the journal are not under test here, and their module loads the whole i18n.
jest.mock('~helpers/verseToReference', () => () => '')

const t = ((key: string) => key) as unknown as TFunction
const now = new Date(2026, 11, 12, 21, 30)

describe('formatJourneyAgo', () => {
  it('says today and yesterday in words, whatever the hour', () => {
    expect(formatJourneyAgo('2026-12-12', 'fr', t, now)).toBe('journey.ago.today')
    expect(formatJourneyAgo('2026-12-11', 'fr', t, now)).toBe('journey.ago.yesterday')
  })

  it('counts older days from the start of today, as the highlights say it', () => {
    expect(formatJourneyAgo('2026-12-09', 'fr', t, now)).toBe('il y a 3 jours')
    expect(formatJourneyAgo('2026-12-09', 'en', t, now)).toBe('3 days ago')
    expect(formatJourneyAgo('2025-08-23', 'fr', t, now)).toBe('il y a plus d’un an')
  })
})
