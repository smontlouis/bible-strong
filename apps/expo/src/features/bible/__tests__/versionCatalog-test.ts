import {
  getBibleVersionCanonId,
  getBibleVersionVersificationId,
  versions,
} from '~helpers/bibleVersions'
import {
  filterVersionCatalogByAvailability,
  getDefaultExpandedVersionSections,
  getSeededFavoriteVersionIds,
  getVersionCatalogLocation,
  getVersionCatalogSections,
  toggleFavoriteVersion,
  toggleVersionSection,
  type VersionCatalogLabels,
} from '../versionCatalog'
import { migrateBibleVersionAvailability } from '../versionCatalogState'
import {
  getLanguageDefaultStrongBibleVersionId,
  OTHER_INTERFACE_LANGUAGE_BIBLE_VERSION_IDS,
} from '~helpers/strongBiblePublications'

jest.mock('~i18n', () => ({
  getLanguage: () => 'fr',
}))

jest.mock('~features/resources/resourceAvailability', () => ({
  getIfLocalResourceNeedsDownload: jest.fn(),
}))

jest.mock('~helpers/atomWithAsyncStorage', () => jest.fn(() => ({})))

describe('Bibles of the other interface languages', () => {
  it('get the English Strong Bibles, every one of them', () => {
    const otherLanguageIds = Object.values(versions)
      .filter(version => ['es', 'pt', 'de', 'it', 'nl'].includes(version.language ?? ''))
      .map(version => version.id)
      .sort()
    expect([...OTHER_INTERFACE_LANGUAGE_BIBLE_VERSION_IDS].sort()).toEqual(otherLanguageIds)
    expect(getLanguageDefaultStrongBibleVersionId('RV1909')).toBe(
      getLanguageDefaultStrongBibleVersionId('KJV')
    )
  })
})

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
  favorites: 'Mes versions',
  section: key =>
    (
      ({
        fr: 'Français',
        en: 'Anglais',
        original: 'Hébreu, grec · interlinéaire',
        la: 'Latin',
        es: 'Espagnol',
      }) as Record<string, string>
    )[key] ?? key,
}

const ids = (sections: ReturnType<typeof getVersionCatalogSections>) =>
  sections.map(section => [section.key, section.data.map(version => version.id)])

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

  it('orders the sections: my versions, the app language, the originals, then the others by name', () => {
    const sections = getVersionCatalogSections({
      catalog: [versions.VUL, versions.KJV, versions.LSG, versions.BHG, versions.BHS, versions.LXX],
      query: '',
      uiLanguage: 'fr',
      labels,
      favoriteVersionIds: ['KJV', 'LSG'],
      expandedSections: ['favorites', 'fr', 'original', 'en', 'la'],
    })

    expect(ids(sections)).toEqual([
      ['favorites', ['KJV', 'LSG']],
      ['fr', ['LSG']],
      ['original', ['BHG', 'BHS', 'LXX']],
      ['en', ['KJV']],
      ['la', ['VUL']],
    ])
  })

  it('puts English first and French with the other languages when English is the app language', () => {
    const sections = getVersionCatalogSections({
      catalog: [versions.LSG, versions.KJV, versions.BHG, versions.VUL],
      query: '',
      uiLanguage: 'en',
      labels,
    })

    expect(sections.map(section => section.key)).toEqual(['en', 'original', 'fr', 'la'])
  })

  it('unfolds my versions, the app language and the originals by default, and folds the rest', () => {
    const sections = getVersionCatalogSections({
      catalog: [versions.LSG, versions.KJV, versions.NIV, versions.BHG, versions.VUL],
      query: '',
      uiLanguage: 'fr',
      labels,
      favoriteVersionIds: ['LSG'],
    })

    expect(
      sections.map(section => [
        section.key,
        section.collapsed,
        section.data.length,
        section.versionCount,
      ])
    ).toEqual([
      ['favorites', false, 1, 1],
      ['fr', false, 1, 1],
      ['original', false, 1, 1],
      ['en', true, 0, 2],
      ['la', true, 0, 1],
    ])
    expect(getDefaultExpandedVersionSections('en')).toEqual(['en', 'original'])
  })

  it('folds a section without moving it, my versions always open', () => {
    const sections = getVersionCatalogSections({
      catalog: [versions.LSG, versions.KJV, versions.BHG],
      query: '',
      uiLanguage: 'fr',
      labels,
      favoriteVersionIds: ['KJV'],
      expandedSections: ['en'],
    })

    expect(sections.map(section => [section.key, section.collapsed])).toEqual([
      ['favorites', false],
      ['fr', true],
      ['original', true],
      ['en', false],
    ])
  })

  it('leaves out my versions when none of them is in the catalog', () => {
    const sections = getVersionCatalogSections({
      catalog: [versions.LSG],
      query: '',
      uiLanguage: 'fr',
      labels,
      favoriteVersionIds: ['NASB1995'],
    })

    expect(sections.map(section => section.key)).toEqual(['fr'])
  })

  it('searches every language, folded or not, without case or accent sensitivity', () => {
    const byName = getVersionCatalogSections({
      catalog: Object.values(versions),
      query: 'hebraique',
      uiLanguage: 'fr',
      labels,
      favoriteVersionIds: ['BHG'],
      expandedSections: [],
    })
    const byCode = getVersionCatalogSections({
      catalog: Object.values(versions),
      query: 'nasb1995',
      uiLanguage: 'fr',
      labels,
      expandedSections: [],
    })

    expect(ids(byName)).toEqual([['original', ['BHG']]])
    expect(byName[0].collapsed).toBe(false)
    expect(byName[0].collapsible).toBe(false)
    expect(ids(byCode)).toEqual([['en', ['NASB1995']]])
  })

  it('finds every version of a language by its name or its code', () => {
    for (const query of ['latin', 'LA', 'anglais', 'en']) {
      const sections = getVersionCatalogSections({
        catalog: [versions.LSG, versions.KJV, versions.NIV, versions.VUL],
        query,
        uiLanguage: 'fr',
        labels,
      })
      expect(sections.map(section => section.key)).toContain(
        query.toLowerCase().startsWith('l') ? 'la' : 'en'
      )
    }

    const english = getVersionCatalogSections({
      catalog: [versions.LSG, versions.KJV, versions.NIV],
      query: 'Anglais',
      uiLanguage: 'fr',
      labels,
    })
    expect(ids(english)).toEqual([['en', ['KJV', 'NIV']]])
  })

  it('finds the Hebrew and Greek Bible under the interlinear Bibles it replaces', () => {
    for (const query of ['interlineaire', 'Interlinear', 'hébreu', 'greek']) {
      const sections = getVersionCatalogSections({
        catalog: Object.values(versions),
        query,
        uiLanguage: 'fr',
        labels,
      })

      expect(sections.flatMap(section => section.data.map(version => version.id))).toContain('BHG')
    }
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

  it('gives each new language its own section, led by its classic translation', () => {
    const catalog = Object.values(versions)
    const sections = getVersionCatalogSections({
      catalog,
      query: '',
      uiLanguage: 'fr',
      labels,
      expandedSections: ['fr', 'original', 'de', 'es', 'it', 'nl', 'pt'],
    })
    const byKey = Object.fromEntries(sections.map(section => [section.key, section]))

    expect(sections.map(section => section.key)).toEqual(
      expect.arrayContaining(['fr', 'original', 'en', 'la', 'de', 'es', 'it', 'nl', 'pt'])
    )
    expect(byKey.de.data[0].id).toBe('LUTH1912')
    expect(byKey.es.data[0].id).toBe('RV1909')
    expect(byKey.it.data[0].id).toBe('RIV1927')
    expect(byKey.nl.data[0].id).toBe('SV1917')
    expect(byKey.pt.data[0].id).toBe('BLIVRE')
    expect(sections.reduce((count, section) => count + section.versionCount, 0)).toBe(
      catalog.length
    )
  })

  it('names a language without a translated label', () => {
    const sections = getVersionCatalogSections({
      catalog: [versions.LSG, { ...versions.KJV, id: 'RV1909', language: 'es' as never }],
      query: '',
      uiLanguage: 'fr',
      labels,
      expandedSections: ['fr', 'es'],
    })

    expect(sections.map(section => [section.key, section.title])).toEqual([
      ['fr', 'Français'],
      ['es', 'Espagnol'],
    ])
  })

  it('returns no sections when the search has no result', () => {
    expect(
      getVersionCatalogSections({
        catalog: Object.values(versions),
        query: 'does-not-exist',
        uiLanguage: 'fr',
        labels,
      })
    ).toEqual([])
  })

  it('takes hidden languages out of the list and the search, but not out of my versions', () => {
    const options = {
      catalog: [versions.LSG, versions.KJV, versions.RIV1927, versions.BLIVRE],
      uiLanguage: 'fr' as const,
      labels,
      favoriteVersionIds: ['LSG', 'RIV1927'],
      hiddenSections: ['it', 'pt'],
    }

    const sections = getVersionCatalogSections({ ...options, query: '' })
    expect(sections.map(section => section.key)).toEqual(['favorites', 'fr', 'en'])
    expect(sections[0].data.map(version => version.id)).toEqual(['LSG', 'RIV1927'])
    expect(getVersionCatalogSections({ ...options, query: 'riveduta' })).toEqual([])
  })

  it('locates a selected version in the visible section model, my versions first', () => {
    const sections = getVersionCatalogSections({
      catalog: [versions.LSG, versions.KJV, versions.VUL],
      query: '',
      uiLanguage: 'fr',
      labels,
      favoriteVersionIds: ['LSG'],
      expandedSections: ['favorites', 'fr', 'en'],
    })

    expect(getVersionCatalogLocation(sections, 'LSG')).toEqual({ sectionIndex: 0, itemIndex: 0 })
    expect(getVersionCatalogLocation(sections, 'KJV')).toEqual({ sectionIndex: 2, itemIndex: 0 })
    expect(getVersionCatalogLocation(sections, 'VUL')).toBeNull()
  })
})

describe('Bible version preferences', () => {
  it('seeds my versions with the default Bible, then the downloaded ones, once each', () => {
    expect(getSeededFavoriteVersionIds('LSG', ['BHG', 'LSG', 'KJV'])).toEqual(['LSG', 'BHG', 'KJV'])
    expect(getSeededFavoriteVersionIds(undefined, [])).toEqual([])
  })

  it('adds and removes a favourite, keeping the order of the others', () => {
    expect(toggleFavoriteVersion(['LSG', 'BHG'], 'KJV')).toEqual(['LSG', 'BHG', 'KJV'])
    expect(toggleFavoriteVersion(['LSG', 'BHG', 'KJV'], 'BHG')).toEqual(['LSG', 'KJV'])
  })

  it('folds and unfolds a section', () => {
    expect(toggleVersionSection(['favorites', 'fr'], 'fr')).toEqual(['favorites'])
    expect(toggleVersionSection(['favorites'], 'es')).toEqual(['favorites', 'es'])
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
