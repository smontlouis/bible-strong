import {
  getDefaultOfflineSetupFolderOptionIds,
  getOfflineSetupFolderSections,
  getOfflineSetupLockedOptionIds,
  resolveOfflineSetupFolderSelections,
  resolveOfflineSetupFolderOptionIds,
  toggleOfflineSetupFolderOption,
} from '../offlineSetupPresets'

jest.mock('~helpers/bibleVersions', () => ({
  versions: {
    LSG: { id: 'LSG', name: 'Segond', language: 'fr', readingProfile: 'word-for-word' },
    DBY: { id: 'DBY', name: 'Darby FR', language: 'fr', readingProfile: 'word-for-word' },
    DBR: { id: 'DBR', name: 'Rabbinat', language: 'fr', readingProfile: 'balanced' },
    KJV: { id: 'KJV', name: 'King James', language: 'en', readingProfile: 'word-for-word' },
    NASB2020: {
      id: 'NASB2020',
      name: 'NASB',
      language: 'en',
      readingProfile: 'word-for-word',
    },
    NASB1995: {
      id: 'NASB1995',
      name: 'NASB 1995',
      language: 'en',
      readingProfile: 'word-for-word',
    },
    BSB: { id: 'BSB', name: 'BSB', language: 'en', readingProfile: 'balanced' },
    ASV: { id: 'ASV', name: 'ASV', language: 'en', readingProfile: 'word-for-word' },
    DARBY: { id: 'DARBY', name: 'Darby EN', language: 'en', readingProfile: 'word-for-word' },
    RLT: { id: 'RLT', name: 'RLT', language: 'en', readingProfile: 'thought-for-thought' },
    RWEBSTER: {
      id: 'RWEBSTER',
      name: 'RWebster',
      language: 'en',
      readingProfile: 'word-for-word',
    },
    RV1895: { id: 'RV1895', name: 'RV1895', language: 'en', readingProfile: 'word-for-word' },
    BHG: { id: 'BHG', name: 'Hebrew & Greek', language: 'he-grc', readingProfile: null },
  },
}))

jest.mock('~helpers/databases', () => ({
  databases: jest.fn((lang: string) => ({
    DICTIONNAIRE: { name: `Dictionary ${lang}`, desc: '' },
    NAVE: { name: `Nave ${lang}`, desc: '' },
    TRESOR: { name: 'Cross references', desc: '' },
    MHY: { name: 'Commentary', desc: '' },
    TIMELINE: { name: `Timeline ${lang}`, desc: '' },
  })),
}))

jest.mock('~helpers/languageUtils', () => ({
  getDefaultBibleVersion: jest.fn((lang: string) => (lang === 'fr' ? 'LSG' : 'KJV')),
  getResourceLanguageForAppLanguage: (lang: string) => (lang === 'fr' ? 'fr' : 'en'),
}))

jest.mock('~features/resources/dictionaryAccess', () => ({
  KNOWN_DICTIONARY_WORKS: [
    {
      resource: { work: 'westphal', language: 'fr' },
      resourceId: 'WESTPHAL',
      title: 'Westphal',
      abbreviation: 'Westphal',
      authors: ['Alexandre Westphal'],
      description: '',
      offlineDownload: true,
    },
    {
      resource: { work: 'bost', language: 'fr' },
      resourceId: 'BOST',
      title: 'Bost',
      abbreviation: 'Bost',
      authors: ['Jean-Augustin Bost'],
      description: '',
      offlineDownload: true,
    },
    {
      resource: { work: 'smith', language: 'en' },
      resourceId: 'SMITH',
      title: 'Smith’s Bible Dictionary',
      abbreviation: 'Smith',
      authors: ['William Smith'],
      description: 'Historical Bible dictionary covering people, places, institutions and customs.',
      offlineDownload: true,
    },
  ],
}))

jest.mock('~helpers/strongBiblePublications', () => ({
  STRONG_BIBLE_PUBLICATIONS: {
    LSG: {},
    DBY: {},
    DBR: {},
    KJV: {},
    NASB2020: {},
    NASB1995: {},
    BSB: {},
    ASV: {},
    DARBY: {},
    RLT: {},
    RWEBSTER: {},
    RV1895: {},
  },
  FRENCH_STRONG_BIBLE_PRIORITY: ['LSG', 'DBY', 'DBR'],
  ENGLISH_STRONG_BIBLE_PRIORITY: [
    'KJV',
    'NASB2020',
    'NASB1995',
    'BSB',
    'ASV',
    'DARBY',
    'RLT',
    'RWEBSTER',
    'RV1895',
  ],
}))

describe('offline setup folders', () => {
  it('suggests the language-specific default Bible but allows an empty selection', () => {
    expect(getDefaultOfflineSetupFolderOptionIds('fr')).toEqual({
      'read-bible': ['bible:LSG'],
      'understand-words': [],
      'explore-bible': [],
      'original-languages': [],
    })
    const suggested = getOfflineSetupFolderSections('read-bible', 'fr')
      .flatMap(section => section.options)
      .find(option => option.id === 'bible:LSG')
    expect(
      toggleOfflineSetupFolderOption(
        getDefaultOfflineSetupFolderOptionIds('fr'),
        'read-bible',
        suggested!,
        'fr'
      )
    ).toEqual({
      'read-bible': [],
      'understand-words': [],
      'explore-bible': [],
      'original-languages': [],
    })
    expect(
      resolveOfflineSetupFolderOptionIds(
        {
          'read-bible': [],
          'understand-words': [],
          'explore-bible': [],
          'original-languages': [],
        },
        'fr'
      )
    ).toEqual([])
  })

  it('lists only French and English Bibles in the reading folder', () => {
    const sections = getOfflineSetupFolderSections('read-bible', 'fr')
    const options = sections.flatMap(section => section.options)
    expect(options.map(option => option.id)).toEqual(
      expect.arrayContaining(['bible:LSG', 'bible:KJV'])
    )
    expect(options.map(option => option.id)).not.toContain('bible:BHG')
    expect(sections.map(section => section.titleKey)).toEqual([
      undefined,
      'offlineSetup.section.otherLanguages',
    ])
    expect(sections[0]?.options.map(option => option.id)).toEqual([
      'bible:LSG',
      'bible:DBY',
      'bible:DBR',
    ])
    expect(sections[1]?.options.map(option => option.id)).toEqual(
      expect.arrayContaining(['bible:ASV', 'bible:KJV', 'bible:RLT'])
    )
    expect(sections.slice(0, -1).flatMap(section => section.options)).toHaveLength(3)
    expect(sections.at(-1)?.options).toHaveLength(9)
    expect(sections.at(-1)?.options.every(option => option.language === 'en')).toBe(true)
    expect(sections.at(-1)?.collapsedByDefault).toBe(true)
    expect(options.filter(option => option.id === 'bible:LSG')).toHaveLength(1)
  })

  it('pins KJV above every section for English without duplicating it', () => {
    const sections = getOfflineSetupFolderSections('read-bible', 'en')
    const options = sections.flatMap(section => section.options)

    expect(sections[0]?.titleKey).toBeUndefined()
    expect(sections[0]?.options[0]?.id).toBe('bible:KJV')
    expect(options.filter(option => option.id === 'bible:KJV')).toHaveLength(1)
  })

  it('uses the default Strong Bible catalog sections and ordering', () => {
    const sections = getOfflineSetupFolderSections('understand-words', 'en')

    expect(sections.map(section => section.titleKey)).toEqual([
      undefined,
      'offlineSetup.section.otherLanguages',
    ])
    expect(sections[0]?.options.slice(0, 4).map(option => option.id)).toEqual([
      'strong-lexicon:simple-en',
      'strong-lexicon:core',
      'strong-lexicon:resources',
      'strong-lexicon:entities',
    ])
    expect(sections.at(-1)?.collapsedByDefault).toBe(true)
  })

  it('expands a Strong Bible into its base, index, and shared lexicon without duplicates', () => {
    const ids = getDefaultOfflineSetupFolderOptionIds('fr')
    ids['understand-words'] = ['bible-strong:LSG', 'strong-lexicon:simple-fr']
    const resolved = resolveOfflineSetupFolderOptionIds(ids, 'fr')
    const resolvedIds = resolved.map(selection => {
      if (selection.kind === 'bible') return `bible:${selection.versionId}`
      if (selection.kind === 'bible-strong') return `bible-strong:${selection.versionId}`
      if (selection.kind === 'strong-lexicon') {
        return `strong-lexicon:${selection.moduleId ?? 'core'}`
      }
      return selection.kind
    })

    expect(resolvedIds).toHaveLength(3)
    expect(resolvedIds).toEqual(
      expect.arrayContaining(['bible:LSG', 'bible-strong:LSG', 'strong-lexicon:simple-fr'])
    )
  })

  it('synchronizes a shared option across every folder that exposes it', () => {
    const folderOptionIds = getDefaultOfflineSetupFolderOptionIds('fr')
    const core = getOfflineSetupFolderSections('understand-words', 'fr')
      .flatMap(section => section.options)
      .find(option => option.id === 'strong-lexicon:core')!

    const selected = toggleOfflineSetupFolderOption(folderOptionIds, 'understand-words', core, 'fr')

    expect(selected['understand-words']).toContain('strong-lexicon:core')
    expect(selected['original-languages']).toContain('strong-lexicon:core')
    expect(getOfflineSetupLockedOptionIds(selected, 'fr').has('strong-lexicon:core')).toBe(false)
  })

  it('removes detailed dependencies without removing a Strong Bible using the simple lexicon', () => {
    const folderOptionIds = getDefaultOfflineSetupFolderOptionIds('fr')
    folderOptionIds['understand-words'] = ['strong-lexicon:core', 'bible-strong:LSG']
    folderOptionIds['explore-bible'] = ['strong-lexicon:entities']
    folderOptionIds['original-languages'] = ['strong-lexicon:core', 'strong-lexicon:resources']
    const core = getOfflineSetupFolderSections('understand-words', 'fr')
      .flatMap(section => section.options)
      .find(option => option.id === 'strong-lexicon:core')!

    const selected = toggleOfflineSetupFolderOption(folderOptionIds, 'understand-words', core, 'fr')

    expect(selected).toEqual({
      'read-bible': ['bible:LSG'],
      'understand-words': ['bible-strong:LSG'],
      'explore-bible': [],
      'original-languages': [],
    })
  })

  it('links a Strong Bible to the matching reading Bible across folders', () => {
    const folderOptionIds = getDefaultOfflineSetupFolderOptionIds('fr')
    const strongBible = getOfflineSetupFolderSections('understand-words', 'fr')
      .flatMap(section => section.options)
      .find(option => option.id === 'bible-strong:ASV')!

    const selected = toggleOfflineSetupFolderOption(
      folderOptionIds,
      'understand-words',
      strongBible,
      'fr'
    )

    expect(selected['read-bible']).toContain('bible:ASV')
    expect(selected['understand-words']).toContain('bible-strong:ASV')
    expect(selected['understand-words']).toContain('strong-lexicon:simple-fr')
    const lockedOptionIds = getOfflineSetupLockedOptionIds(selected, 'fr')
    expect(lockedOptionIds.has('bible:ASV')).toBe(true)
    expect(lockedOptionIds.has('strong-lexicon:simple-fr')).toBe(true)

    const readingBible = getOfflineSetupFolderSections('read-bible', 'fr')
      .flatMap(section => section.options)
      .find(option => option.id === 'bible:ASV')!
    const withoutReadingBible = toggleOfflineSetupFolderOption(
      selected,
      'read-bible',
      readingBible,
      'fr'
    )

    expect(withoutReadingBible['read-bible']).not.toContain('bible:ASV')
    expect(withoutReadingBible['understand-words']).not.toContain('bible-strong:ASV')
  })

  it('resolves a shared resource only once when it is checked in two folders', () => {
    const folderOptionIds = getDefaultOfflineSetupFolderOptionIds('fr')
    folderOptionIds['understand-words'] = ['strong-lexicon:core']
    folderOptionIds['original-languages'] = ['strong-lexicon:core']

    const coreSelections = resolveOfflineSetupFolderOptionIds(folderOptionIds, 'fr').filter(
      selection => selection.kind === 'strong-lexicon' && selection.moduleId === 'core'
    )

    expect(coreSelections).toHaveLength(1)
  })

  it('resolves only the physical resources represented by one folder', () => {
    const selections = resolveOfflineSetupFolderSelections(
      'understand-words',
      ['strong-lexicon:simple-fr', 'bible-strong:LSG'],
      'fr'
    )
    const selectionKinds = selections.map(selection => selection.kind)

    expect(selectionKinds).toEqual(['strong-lexicon', 'bible', 'bible-strong'])
    expect(selectionKinds).not.toContain('database')
  })

  it('offers commentaries and dictionaries as individual exploration resources', () => {
    const sections = getOfflineSetupFolderSections('explore-bible', 'en')
    const options = sections.flatMap(section => [
      ...section.options,
      ...(section.groups?.flatMap(group => group.options) ?? []),
    ])
    expect(sections.map(section => section.id)).toEqual([
      'dictionaries',
      'commentaries',
      'study-tools',
      'other-languages',
    ])
    expect(
      sections.find(section => section.id === 'dictionaries')?.options.map(({ id }) => id)
    ).toEqual(['dictionary:smith:SMITH:en'])
    expect(
      sections.find(section => section.id === 'dictionaries')?.options.map(({ label }) => label)
    ).toEqual(['William Smith — Smith’s Bible Dictionary'])
    expect(
      sections
        .find(section => section.id === 'dictionaries')
        ?.options.map(({ description }) => description)
    ).toEqual(['Historical Bible dictionary covering people, places, institutions and customs.'])
    expect(
      sections.find(section => section.id === 'commentaries')?.options.map(({ id }) => id)
    ).toEqual(expect.arrayContaining(['commentary:barnes:en', 'commentary:acbc:en']))
    expect(sections.find(section => section.id === 'commentaries')?.collapsedByDefault).toBeFalsy()
    expect(
      sections.find(section => section.id === 'study-tools')?.options.map(({ id }) => id)
    ).toEqual(expect.arrayContaining(['database:TRESOR:fr', 'strong-lexicon:entities']))
    expect(sections.at(-1)?.collapsedByDefault).toBe(true)
    expect(sections.at(-1)?.groups?.map(group => group.id)).toEqual([
      'other-language-dictionaries',
      'other-language-commentaries',
      'other-language-study-tools',
    ])
    expect(options.map(option => option.id)).toEqual(
      expect.arrayContaining([
        'dictionary:smith:SMITH:en',
        'dictionary:westphal:WESTPHAL:fr',
        'dictionary:bost:BOST:fr',
        'commentary:barnes:en',
        'commentary:barnes:fr',
        'database:NAVE:en',
        'database:TRESOR:fr',
        'strong-lexicon:entities',
      ])
    )
    expect(options.map(option => option.id)).not.toContain('commentaries-classics:en')
    expect(options.map(option => option.id)).not.toContain('database:DICTIONNAIRE:en')
    expect(options.map(option => option.id)).not.toContain('database:MHY:fr')
    expect(options.map(option => option.id)).not.toContain('database:MHY:en')
  })

  it.each([
    ['fr', 'en'],
    ['en', 'fr'],
  ] as const)(
    "collapses the %s interface's other-language interlinear option",
    (lang, otherLang) => {
      const sections = getOfflineSetupFolderSections('original-languages', lang)
      const resources = sections.find(section => section.id === 'resources')
      const otherLanguages = sections.find(section => section.id === 'other-languages')

      expect(resources?.titleKey).toBeUndefined()
      expect(resources?.options.map(option => option.id)).toEqual(
        expect.arrayContaining([
          'bible:BHG',
          'strong-lexicon:core',
          'strong-lexicon:resources',
          `bible-interlinear:${lang}`,
        ])
      )
      expect(otherLanguages?.collapsedByDefault).toBe(true)
      expect(otherLanguages?.options.map(option => option.id)).toEqual([
        `bible-interlinear:${otherLang}`,
      ])
    }
  )

  it.each(['read-bible', 'understand-words', 'original-languages'] as const)(
    'keeps only Other languages as a titled section in %s',
    folderId => {
      const sections = getOfflineSetupFolderSections(folderId, 'fr')

      expect(sections.filter(section => section.titleKey).map(section => section.titleKey)).toEqual(
        ['offlineSetup.section.otherLanguages']
      )
    }
  )
})
