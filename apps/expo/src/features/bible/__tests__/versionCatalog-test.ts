import {
  getBibleVersionCanonId,
  getBibleVersionVersificationId,
  versions,
} from '~helpers/bibleVersions'
import {
  filterVersionCatalogByAvailability,
  getVersionCatalogLocation,
  getVersionCatalogSections,
  type VersionCatalogLabels,
} from '../versionCatalog'
import {
  migrateBibleVersionAvailability,
  migrateBibleVersionGrouping,
} from '../versionCatalogState'

jest.mock('~i18n', () => ({
  getLanguage: () => 'fr',
}))

jest.mock('~features/resources/resourceAvailability', () => ({
  getIfLocalResourceNeedsDownload: jest.fn(),
}))

jest.mock('~helpers/atomWithAsyncStorage', () => jest.fn(() => ({})))

describe('Bible version catalog metadata', () => {
  it('reads the néo-Crampon Libre and the Douay-Rheims in 73 books with their own numbering', () => {
    expect(getBibleVersionCanonId('NCL')).toBe('catholic-73')
    expect(getBibleVersionCanonId('DRA')).toBe('catholic-73')
    expect(getBibleVersionVersificationId('NCL')).toBe('bs-ncl')
    expect(getBibleVersionVersificationId('DRA')).toBe('bs-dra')
  })

  it('classifies every current version with the approved language and reading profile', () => {
    const expectedLanguages = {
      fr: [
        'LSG',
        'NBS',
        'NEG79',
        'NVS78P',
        'S21',
        'KJF',
        'DBY',
        'DBR',
        'OST',
        'CHU',
        'BDS',
        'FMAR',
        'LAU',
        'BFC',
        'FRC97',
        'NFC',
        'BCC1923',
        'NCL',
        'PDV2017',
        'POV',
        'LXX_FR',
        'SBLF',
      ],
      en: [
        'KJV',
        'BSB',
        'ASV',
        'DARBY',
        'RLT',
        'RWEBSTER',
        'RV1895',
        'WEB',
        'NKJV',
        'ESV',
        'NIV',
        'EASY',
        'TLV',
        'NASB2020',
        'NASB1995',
        'NET',
        'GW',
        'CSB',
        'NLT',
        'GNT',
        'CEV',
        'DRA',
        'AMP',
        'YLT',
        'BBE',
        'GNV',
        'MSB',
        'WEBU',
        'WMB',
        'LSV',
        'ULB',
        'FBV',
        'T4T',
        'OJB',
      ],
      de: ['LUTH1912', 'ELB1905', 'SCH1951', 'TKW1906', 'ELBBK'],
      es: ['RV1909', 'BES', 'SBLM', 'SBLL', 'RVG', 'V1602P', 'VBL', 'NBVES', 'PDPT'],
      it: ['RIV1927', 'DIO1885', 'IFB'],
      nl: ['SV1917', 'OPW', 'OPV', 'NBG51'],
      pt: ['BLIVRE', 'BPM', 'NBVPT'],
      he: ['BHS', 'DEL'],
      grc: ['LXX', 'SBLGNT', 'TR1624', 'TR1894'],
      la: ['VUL'],
    } as const

    const expectedProfiles = {
      'word-for-word': [
        'LSG',
        'NBS',
        'NEG79',
        'NVS78P',
        'S21',
        'KJF',
        'DBY',
        'DBR',
        'OST',
        'CHU',
        'FMAR',
        'LAU',
        'BCC1923',
        'NCL',
        'LXX_FR',
        'KJV',
        'ASV',
        'DARBY',
        'RLT',
        'RWEBSTER',
        'RV1895',
        'WEB',
        'NKJV',
        'ESV',
        'TLV',
        'NASB1995',
        'NASB2020',
        'AMP',
        'DRA',
        'RIV1927',
        'SV1917',
        'BLIVRE',
        'RV1909',
        'ELB1905',
        'TKW1906',
        'ELBBK',
        'SBLM',
        'SBLL',
        'RVG',
        'V1602P',
        'DIO1885',
        'IFB',
        'NBG51',
        'BPM',
        'SBLF',
        'YLT',
        'GNV',
        'WEBU',
        'WMB',
        'LSV',
        'ULB',
        'OJB',
      ],
      balanced: [
        'BSB',
        'NIV',
        'NET',
        'GW',
        'CSB',
        'LUTH1912',
        'SCH1951',
        'VBL',
        'OPV',
        'MSB',
        'FBV',
      ],
      'thought-for-thought': [
        'BDS',
        'BFC',
        'FRC97',
        'NFC',
        'PDV2017',
        'EASY',
        'NLT',
        'GNT',
        'CEV',
        'BES',
        'NBVES',
        'PDPT',
        'NBVPT',
        'BBE',
      ],
      paraphrase: ['POV', 'OPW', 'T4T'],
      other: ['BHG', 'BHS', 'LXX', 'VUL', 'SBLGNT', 'TR1624', 'TR1894', 'DEL'],
    } as const

    expect(Object.keys(versions)).toHaveLength(88)

    for (const [language, ids] of Object.entries(expectedLanguages)) {
      expect(ids.map(id => versions[id].language)).toEqual(ids.map(() => language))
    }

    for (const [profile, ids] of Object.entries(expectedProfiles)) {
      expect(ids.map(id => versions[id].readingProfile ?? 'other')).toEqual(ids.map(() => profile))
    }
  })
})

const labels: VersionCatalogLabels = {
  languages: {
    fr: 'Français',
    en: 'Anglais',
    he: 'Hébreu',
    grc: 'Grec',
    'he-grc': 'Hébreu et Grec',
    la: 'Latin',
    de: 'Allemand',
    es: 'Espagnol',
    it: 'Italien',
    nl: 'Néerlandais',
    pt: 'Portugais',
  },
  profiles: {
    'word-for-word': 'Mot à mot',
    balanced: 'Équilibrée',
    'thought-for-thought': 'Idée par idée',
    paraphrase: 'Paraphrase',
  },
  other: 'Autres',
}

describe('Bible version catalog query', () => {
  it('keeps only locally downloaded versions when the availability filter is active', () => {
    const catalog = [versions.LSG, versions.NIV, versions.BDS]

    expect(
      filterVersionCatalogByAvailability(catalog, 'downloaded', new Set(['LSG', 'BDS'])).map(
        version => version.id
      )
    ).toEqual(['LSG', 'BDS'])
    expect(filterVersionCatalogByAvailability(catalog, 'all', new Set()).map(v => v.id)).toEqual([
      'LSG',
      'NIV',
      'BDS',
    ])
  })

  it('combines downloaded availability, search, and grouping', () => {
    const downloadedCatalog = filterVersionCatalogByAvailability(
      [versions.LSG, versions.BDS, versions.NLT],
      'downloaded',
      new Set(['BDS', 'NLT'])
    )
    const sections = getVersionCatalogSections({
      catalog: downloadedCatalog,
      grouping: 'style',
      query: 'semeur',
      uiLanguage: 'fr',
      labels,
    })

    expect(sections.map(section => section.key)).toEqual(['thought-for-thought'])
    expect(sections[0].data.map(version => version.id)).toEqual(['BDS'])
  })

  it('searches all known names and codes without case or accent sensitivity', () => {
    const byName = getVersionCatalogSections({
      catalog: Object.values(versions),
      grouping: 'alphabetical',
      query: 'hebraique',
      uiLanguage: 'fr',
      labels,
    })
    const byCode = getVersionCatalogSections({
      catalog: Object.values(versions),
      grouping: 'alphabetical',
      query: 'nasb1995',
      uiLanguage: 'fr',
      labels,
    })

    expect(byName[0].data.map(version => version.id)).toEqual(['BHG'])
    expect(byCode[0].data.map(version => version.id)).toEqual(['NASB1995'])
  })

  it('finds the Hebrew and Greek Bible under the interlinear Bibles it replaces', () => {
    for (const query of ['interlineaire', 'Interlinear', 'hébreu', 'greek']) {
      const sections = getVersionCatalogSections({
        catalog: Object.values(versions),
        grouping: 'alphabetical',
        query,
        uiLanguage: 'fr',
        labels,
      })

      expect(sections[0].data.map(version => version.id)).toContain('BHG')
    }
  })

  it('returns one localized alphabetical list ordered by display name', () => {
    const sections = getVersionCatalogSections({
      catalog: [versions.VUL, versions.LAU, versions.LXX],
      grouping: 'alphabetical',
      query: '',
      uiLanguage: 'en',
      labels,
    })

    expect(sections).toHaveLength(1)
    expect(sections[0].key).toBe('alphabetical')
    expect(sections[0].title).toBe('')
    expect(sections[0].data.map(version => [version.id, version.displayName])).toEqual([
      ['VUL', 'Clementine Vulgate (Latin)'],
      ['LAU', 'Lausanne Bible 1872'],
      ['LXX', 'Septuagint (OT)'],
    ])
  })

  it('keeps the families of a language together at its head, and the alphabet for the rest', () => {
    const sections = getVersionCatalogSections({
      catalog: [
        versions.BDS,
        versions.FRC97,
        versions.NEG79,
        versions.DBY,
        versions.LSG,
        versions.CHU,
        versions.S21,
        versions.BFC,
      ],
      grouping: 'language',
      query: '',
      uiLanguage: 'fr',
      labels,
    })

    expect(sections[0].data.map(version => version.id)).toEqual([
      'LSG',
      'S21',
      'NEG79',
      'DBY',
      'BFC',
      'FRC97',
      'CHU',
      'BDS',
    ])
  })

  it('puts the Hebrew and Greek section just before the Greek one', () => {
    const sections = getVersionCatalogSections({
      catalog: [versions.VUL, versions.KJV, versions.LSG, versions.BHG, versions.BHS, versions.LXX],
      grouping: 'language',
      query: '',
      uiLanguage: 'fr',
      labels,
    })

    expect(sections.map(section => section.key)).toEqual(['fr', 'en', 'he-grc', 'grc', 'he', 'la'])
    expect(sections.map(section => section.title)).toEqual([
      'Français',
      'Anglais',
      'Hébreu et Grec',
      'Grec',
      'Hébreu',
      'Latin',
    ])
  })

  it('keeps the Hebrew and Greek section before the Greek one when English is the app language', () => {
    const sections = getVersionCatalogSections({
      catalog: [versions.LSG, versions.KJV, versions.BHG, versions.LXX, versions.VUL],
      grouping: 'language',
      query: '',
      uiLanguage: 'en',
      labels,
    })

    expect(sections.map(section => section.key)).toEqual(['en', 'fr', 'he-grc', 'grc', 'la'])
  })

  it('orders style sections by the approved spectrum and collects null profiles under Other', () => {
    const sections = getVersionCatalogSections({
      catalog: [versions.POV, versions.BHG, versions.NIV, versions.BDS, versions.LSG],
      grouping: 'style',
      query: '',
      uiLanguage: 'fr',
      labels,
    })

    expect(sections.map(section => section.key)).toEqual([
      'word-for-word',
      'balanced',
      'thought-for-thought',
      'paraphrase',
      'other',
    ])
    expect(sections.map(section => section.data[0].id)).toEqual(['LSG', 'NIV', 'BDS', 'POV', 'BHG'])
  })

  it('applies search inside the active grouping and removes empty sections', () => {
    const sections = getVersionCatalogSections({
      catalog: [versions.LSG, versions.NIV, versions.BDS, versions.POV, versions.BHG],
      grouping: 'style',
      query: 'semeur',
      uiLanguage: 'fr',
      labels,
    })

    expect(sections.map(section => section.key)).toEqual(['thought-for-thought'])
    expect(sections[0].data.map(version => version.id)).toEqual(['BDS'])
  })

  it('returns no sections when the search has no result', () => {
    expect(
      getVersionCatalogSections({
        catalog: Object.values(versions),
        grouping: 'language',
        query: 'does-not-exist',
        uiLanguage: 'fr',
        labels,
      })
    ).toEqual([])
  })

  it('locates a selected version in the visible section model', () => {
    const sections = getVersionCatalogSections({
      catalog: [versions.LSG, versions.KJV, versions.VUL],
      grouping: 'language',
      query: '',
      uiLanguage: 'fr',
      labels,
    })

    expect(getVersionCatalogLocation(sections, 'KJV')).toEqual({ sectionIndex: 1, itemIndex: 0 })
    expect(getVersionCatalogLocation(sections, 'NASB1995')).toBeNull()
  })
})

describe('Bible version grouping preference', () => {
  it('uses one local persisted preference with language as its initial value', () => {
    const atomWithAsyncStorageMock = jest.requireMock(
      '../../../helpers/atomWithAsyncStorage'
    ) as jest.Mock

    expect(atomWithAsyncStorageMock).toHaveBeenCalledWith(
      'bibleVersionGrouping.v1',
      'language',
      expect.objectContaining({ migrate: migrateBibleVersionGrouping })
    )
  })

  it('preserves valid persisted groupings and repairs invalid values to language', () => {
    expect(migrateBibleVersionGrouping('alphabetical')).toBe('alphabetical')
    expect(migrateBibleVersionGrouping('style')).toBe('style')
    expect(migrateBibleVersionGrouping('unknown')).toBe('language')
    expect(migrateBibleVersionGrouping(null)).toBe('language')
  })
})

describe('Bible version availability preference', () => {
  it('persists the availability filter locally with all versions as its initial value', () => {
    const atomWithAsyncStorageMock = jest.requireMock(
      '../../../helpers/atomWithAsyncStorage'
    ) as jest.Mock

    expect(atomWithAsyncStorageMock).toHaveBeenCalledWith(
      'bibleVersionAvailability.v1',
      'all',
      expect.objectContaining({ migrate: migrateBibleVersionAvailability })
    )
  })

  it('preserves valid persisted filters and repairs invalid values to all', () => {
    expect(migrateBibleVersionAvailability('downloaded')).toBe('downloaded')
    expect(migrateBibleVersionAvailability('all')).toBe('all')
    expect(migrateBibleVersionAvailability('unknown')).toBe('all')
    expect(migrateBibleVersionAvailability(null)).toBe('all')
  })
})
