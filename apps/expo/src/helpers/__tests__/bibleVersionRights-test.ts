import { versions } from '../bibleVersions'
import { getSiteName, getVersionCreditLine, getVersionLicence } from '../bibleVersionRights'

jest.mock('~i18n', () => ({ getLanguage: () => 'fr' }))
jest.mock('~features/resources/resourceAvailability', () => ({
  getIfLocalResourceNeedsDownload: jest.fn(),
}))

const t = (key: string) => key

describe('version rights', () => {
  it('shows the holder with the licence on one line', () => {
    expect(getVersionCreditLine(versions.BLIVRE, t)).toBe(
      '© 2018 Diego Santos, Mario Sérgio e Marco Teles · CC BY 3.0 BR'
    )
    expect(getVersionCreditLine(versions.LUTH1912, t)).toBe('versionRights.publicDomain')
    expect(getVersionCreditLine(versions.SBLF, t)).toBe(
      'versionRights.publicDomain · versionRights.draft'
    )
    expect(getVersionCreditLine(versions.LSG, t)).toBe('1910 - Libre de droit')
  })

  it('never names the source in the list', () => {
    for (const version of Object.values(versions)) {
      expect(getVersionCreditLine(version, t)).not.toMatch(/ebible/i)
    }
  })

  it('gives every text read on eBible.org its rights, and a link to each licence that asks for it', () => {
    const texts = Object.values(versions).filter(version =>
      version.sourceUrl?.includes('ebible.org')
    )
    expect(texts.length).toBeGreaterThan(30)
    for (const version of texts) {
      expect({ id: version.id, rights: Boolean(version.rights) }).toEqual({
        id: version.id,
        rights: true,
      })
      const inPublicDomain = version.rights?.licence === 'public-domain'
      if (!inPublicDomain && !version.rights?.notice) {
        expect(getVersionLicence(version, t)?.url).toMatch(/^https:/)
      }
      if (!inPublicDomain && version.rights?.licence !== 'cc0') expect(version.c).toMatch(/^© /)
    }
  })

  it('shortens an address to its site', () => {
    expect(getSiteName('https://ebible.org/details.php?id=nld')).toBe('ebible.org')
    expect(getSiteName('https://www.biblica.com/')).toBe('biblica.com')
    expect(getSiteName('https://sites.google.com/site/biblialivre/')).toBe('biblialivre')
  })
})
