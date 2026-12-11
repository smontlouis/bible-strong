import coverage from '../../../../../packages/resource-domain/src/fixtures/bibleCoverageLastVerses.json'
import { getBibleVersionBookIds, versions } from '../bibleVersions'

jest.mock('~i18n', () => ({
  getLanguage: () => 'fr',
}))

jest.mock('~features/resources/resourceAvailability', () => ({
  getIfLocalResourceNeedsDownload: jest.fn(),
}))

// The chapters each published Bible holds, keyed by version then `book-chapter` (or book).
const bibles = (coverage as { bibles: Record<string, Record<string, unknown>> }).bibles
const booksOf = (version: string) =>
  [...new Set(Object.keys(bibles[version]).map(key => Number(key.split('-')[0])))].sort(
    (a, b) => a - b
  )

describe('the Testament of a Bible', () => {
  // A Bible marked with one Testament holds exactly its books, and an unmarked one holds both.
  it.each(Object.keys(bibles).filter(version => versions[version]))(
    'matches what %s holds',
    version => {
      const held = booksOf(version)
      const expected = getBibleVersionBookIds(version)
        .filter(book => book <= 66)
        .sort((a, b) => a - b)
      expect(held).toEqual(expected)
    }
  )

  it('keeps only the New Testament of Parole vivante', () => {
    expect(versions.POV.testament).toBe('new')
    expect(getBibleVersionBookIds('POV')).toEqual(Array.from({ length: 27 }, (_, i) => 40 + i))
  })
})
