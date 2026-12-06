import { getBibleVersionCanonId, getBibleVersionVersificationId, versions } from '../bibleVersions'

jest.mock('~i18n', () => ({
  getLanguage: () => 'fr',
}))

jest.mock('~features/resources/resourceAvailability', () => ({
  getIfLocalResourceNeedsDownload: jest.fn(),
}))

describe('Catholic Bible versions', () => {
  // The numbering each one is published under (ADR-0120): FRC97 shares the BFC's.
  it.each([
    ['BFC', 'bs-bfc'],
    ['FRC97', 'bs-bfc'],
    ['NFC', 'bs-nfc'],
    ['PDV2017', 'bs-pdv'],
  ])('exposes the deuterocanonical canon for %s', (versionId, versificationId) => {
    expect(versions[versionId]?.canonId).toBe('catholic-73')
    expect(getBibleVersionCanonId(versionId)).toBe('catholic-73')
    expect(getBibleVersionVersificationId(versionId)).toBe(versificationId)
  })

  it('declares Crampon extended Esther and Daniel explicitly', () => {
    expect(getBibleVersionCanonId('BCC1923')).toBe('catholic-73')
    expect(getBibleVersionVersificationId('BCC1923')).toBe(
      'bible-strong-catholic-extended-esther-daniel'
    )
  })

  it('does not change the canon of unrelated editions', () => {
    expect(getBibleVersionCanonId('LSG')).toBe('protestant-66')
    expect(getBibleVersionCanonId('VUL')).toBe('clementine-vulgate')
  })
})
