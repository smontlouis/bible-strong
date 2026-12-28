import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { KidsStoryPageData } from './kids.functions'
import addresses from './kidsAddresses.json'
import { kidsKeyOf, kidsSlug } from './kidsAddresses'
import {
  buildKidsCatalog,
  isKidsPersonIndexed,
  parseKidsFile,
  searchKidsCatalog,
  type KidsIndex,
  type KidsTitles,
} from './kidsCatalog'
import { buildKidsStoryHead } from './kidsHead'
import { contentPathLanguage } from '../resources/contentLanguages'
import { KIDS_INDEXED_LANGUAGES, KIDS_LANGUAGES } from './kidsLanguages'
import { kidsReferenceChapters, parseKidsReference } from './kidsReference'
import { buildWebAppKidsUrl, parseKidsRoute, readKidsAge } from './kidsRoutes'
import { gentleKidsPage, splitKidsPage } from './kidsText'
import { KIDS_MESSAGES } from './messages'

describe('Addresses of the children’s stories', () => {
  it('reads a language and a slug, and gives the canonical lowercase', () => {
    expect(parseKidsRoute({ language: 'FR', slug: 'Cain-Et-Abel' })).toEqual({
      language: 'fr',
      slug: 'cain-et-abel',
    })
    expect(parseKidsRoute({ language: 'es' })).toEqual({ language: 'es' })
    expect(parseKidsRoute({ language: 'xx' })).toBeUndefined()
    expect(parseKidsRoute({ language: 'fr', slug: 'cain et abel' })).toBeUndefined()
    expect(parseKidsRoute({ language: 'fr', slug: '-cain' })).toBeUndefined()
  })

  it('knows the language of a page from its path', () => {
    expect(contentPathLanguage('/kids/de/noah')).toBe('de')
    expect(contentPathLanguage('/kids/nl')).toBe('nl')
    expect(contentPathLanguage('/kidsland/nl')).toBeUndefined()
    expect(contentPathLanguage('/atlas/fr')).toBeUndefined()
  })

  it('has a page for the ages the stories start at, and no other', () => {
    expect([readKidsAge('4'), readKidsAge('6'), readKidsAge('8')]).toEqual([4, 6, 8])
    expect(readKidsAge('5')).toBeUndefined()
  })

  it('leads to the story in the study workspace', () => {
    expect(buildWebAppKidsUrl()).toMatch(/\/kids$/u)
    expect(buildWebAppKidsUrl('jonas-1')).toMatch(/\/kids\/read\?id=jonas-1$/u)
  })

  it.each(KIDS_LANGUAGES)('has one address for each thing named in %s', language => {
    for (const kind of ['stories', 'series', 'people'] as const) {
      const slugs = addresses[language][kind] as Record<string, string>
      const values = Object.values(slugs)
      expect(new Set(values).size).toBe(values.length)
      expect(values.filter(slug => !parseKidsRoute({ language, slug }))).toEqual([])
      // The same things are named in every language.
      expect(Object.keys(slugs).sort()).toEqual(Object.keys(addresses.fr[kind]).sort())
    }
  })

  it('keeps the words of the lists free', () => {
    for (const language of KIDS_LANGUAGES) {
      const slugs = Object.values(addresses[language].stories)
      expect(slugs.filter(slug => ['series', 'people', 'ages'].includes(slug))).toEqual([])
    }
  })

  it('goes from a story to its address and back', () => {
    expect(kidsSlug('fr', 'stories', 'commencements-4')).toBe('cain-et-abel')
    expect(kidsKeyOf('fr', 'stories', 'cain-et-abel')).toBe('commencements-4')
    expect(kidsKeyOf('es', 'stories', 'cain-y-abel')).toBe('commencements-4')
    // Published after the file was written.
    expect(kidsSlug('fr', 'stories', 'nouvelle-1')).toBe('nouvelle-1')
    expect(kidsKeyOf('fr', 'stories', 'nouvelle-1')).toBe('nouvelle-1')
  })
})

describe('Where a story is told', () => {
  it.each([
    ['Genesis 4:1-16', { book: 1, chapter: 4, verse: 1, endVerse: 16 }],
    ['Genesis 1:1-2:3', { book: 1, chapter: 1 }],
    ['1 Samuel 17', { book: 9, chapter: 17 }],
    ['Psalm 23:1-6', { book: 19, chapter: 23, verse: 1, endVerse: 6 }],
    ['Nowhere 3:1', undefined],
    ['', undefined],
  ])('reads %s', (reference, expected) => {
    expect(parseKidsReference(reference)).toEqual(expected)
  })

  it('covers every chapter from the first to the last', () => {
    expect(kidsReferenceChapters('Genesis 6:5-7:16')).toEqual({ book: 1, chapters: [6, 7] })
    expect(kidsReferenceChapters('Genesis 4:1-16')).toEqual({ book: 1, chapters: [4] })
    expect(kidsReferenceChapters('Nowhere 1')).toBeUndefined()
  })
})

describe('Words of a page', () => {
  const page = 'Caïn se lève. <sensible>Il tue son frère Abel.</sensible> Dieu parle à Caïn.'

  it('marks the first mention of a person and the hard sentences', () => {
    const parts = splitKidsPage(page, [
      ['cain', 'Caïn'],
      ['abel', 'Abel'],
    ])
    expect(parts.map(({ text }) => text).join('')).toBe(
      'Caïn se lève. Il tue son frère Abel. Dieu parle à Caïn.'
    )
    expect(parts.filter(({ person }) => person)).toEqual([
      { text: 'Caïn', person: 'cain' },
      { text: 'Abel', person: 'abel', hard: true },
    ])
    expect(
      parts
        .filter(({ hard }) => hard)
        .map(({ text }) => text)
        .join('')
    ).toBe('Il tue son frère Abel.')
  })

  it('never finds a name inside a word', () => {
    expect(splitKidsPage('Adama est loin.', [['adam', 'Adam']])).toEqual([
      { text: 'Adama est loin.' },
    ])
  })

  it('quotes a page without its hard sentences, nor their marks', () => {
    expect(gentleKidsPage(page)).toBe('Caïn se lève. Dieu parle à Caïn.')
    expect(gentleKidsPage('Il part.</sensible>')).toBe('Il part.')
  })
})

const index: KidsIndex = {
  series: [
    {
      k: 'commencements',
      h: [
        { e: 1, a: 4, m: 4, n: 6, c: 2, g: [0] },
        { e: 2, a: 8, m: 3, n: 5, c: 1, g: [0, 1] },
      ],
    },
    { k: 'noel', h: [{ e: 1, a: 4, m: 3, n: 5, c: 1, g: [0] }] },
  ],
  people: [{ s: 'eve', u: 'Eve@Gen.2.18' }, { s: 'abel' }],
  periods: [{ bg: [{ s: ['commencements'] }] }, { bg: [{ s: ['noel'] }] }],
  files: {},
}
const titles: KidsTitles = {
  periods: [
    { t: 'Au commencement', d: '' },
    { t: 'Jésus', d: '' },
  ],
  series: { commencements: 'Les commencements', noel: 'Noël' },
  stories: {
    'commencements-1': { t: 'Le rêve du jardin', r: 'Genèse 2' },
    'commencements-2': { t: 'Ève et ses fils', r: 'Genèse 4', w: 'Un frère tue son frère.' },
    'noel-1': { t: 'Une nuit', r: 'Luc 2' },
  },
  people: { eve: { n: 'Ève', d: '' }, abel: { n: 'Abel', d: '' } },
}

describe('Catalogue', () => {
  const catalog = buildKidsCatalog(index, titles)

  it('joins what no language changes with the titles of one', () => {
    expect(catalog.stories.map(({ id }) => id)).toEqual([
      'commencements-1',
      'commencements-2',
      'noel-1',
    ])
    expect(catalog.storyById.get('commencements-2')).toMatchObject({
      warning: 'Un frère tue son frère.',
      age: 8,
    })
    expect(catalog.series.map(({ newTestament }) => newTestament)).toEqual([false, true])
    expect(catalog.people.map(isKidsPersonIndexed)).toEqual([true, false])
  })

  it('finds the start of a word, whatever the accents, titles first', () => {
    const found = searchKidsCatalog(catalog, 'eve')
    // « rêve » holds the word and is not an answer by its title: Ève is in that story.
    expect(found.stories.map(({ id }) => id)).toEqual([
      'commencements-2',
      'commencements-1',
      'noel-1',
    ])
    expect(found.people.map(({ key }) => key)).toEqual(['eve'])
    expect(searchKidsCatalog(catalog, 'reve').stories.map(({ id }) => id)).toEqual([
      'commencements-1',
    ])
    expect(searchKidsCatalog(catalog, '  ')).toEqual({ stories: [], people: [] })
  })

  it('refuses a file of another format or version', () => {
    expect(parseKidsFile({ format: 'bible-strong-kids', version: 1 })).toBeDefined()
    expect(parseKidsFile({ format: 'bible-strong-kids', version: 2 })).toBeUndefined()
    expect(parseKidsFile(null)).toBeUndefined()
  })
})

const storyPage = (language: (typeof KIDS_LANGUAGES)[number]): KidsStoryPageData => {
  const path = `/kids/${language}/${kidsSlug(language, 'stories', 'commencements-4')}`
  return {
    language,
    languagePaths: Object.fromEntries(
      KIDS_LANGUAGES.map(other => [
        other,
        `/kids/${other}/${kidsSlug(other, 'stories', 'commencements-4')}`,
      ])
    ) as KidsStoryPageData['languagePaths'],
    id: 'commencements-4',
    path,
    title: 'Caïn et Abel',
    reference: 'Genèse 4:1-16',
    age: 8,
    minutes: 3,
    picture: 'https://media.example/t.avif',
    pages: [],
    question: '',
    people: [],
    series: { title: 'Les commencements', path: '/kids/fr/series/x', position: 4, storyCount: 8 },
    description: 'Une histoire.',
    sharePicture: 'https://media.example/share.jpg',
    appUrl: 'https://web.example/kids',
  }
}

describe('Head of a story', () => {
  const linksOf = (language: (typeof KIDS_LANGUAGES)[number]) =>
    buildKidsStoryHead(storyPage(language)).links.flatMap(link =>
      'hrefLang' in link ? [[link.hrefLang, new URL(link.href).pathname]] : []
    )
  const robotsOf = (language: (typeof KIDS_LANGUAGES)[number]) =>
    buildKidsStoryHead(storyPage(language)).meta.flatMap(meta =>
      'name' in meta && meta.name === 'robots' && 'content' in meta ? [meta.content] : []
    )

  it('names the indexed languages as alternates, English for any other reader', () => {
    expect(linksOf('fr')).toEqual([
      ['fr', '/kids/fr/cain-et-abel'],
      ['en', '/kids/en/cain-and-abel'],
      ['x-default', '/kids/en/cain-and-abel'],
    ])
    expect(robotsOf('fr').join()).not.toContain('noindex')
  })

  it.each(KIDS_LANGUAGES.filter(language => !KIDS_INDEXED_LANGUAGES.includes(language)))(
    'keeps %s out of the search engines until it has been read',
    language => {
      expect(robotsOf(language)).toEqual(['noindex, follow'])
      expect(linksOf(language)).toEqual([])
    }
  )
})

describe('Words of the interface', () => {
  const marksOf = (value: unknown): string[] =>
    [...JSON.stringify(value).matchAll(/\{[a-z]+\}/gu)].map(([mark]) => mark).sort()

  it.each(KIDS_LANGUAGES)('says everything in %s, with the marks the pages fill', language => {
    const french = KIDS_MESSAGES.fr as Record<string, unknown>
    const messages = KIDS_MESSAGES[language] as Record<string, unknown>
    expect(Object.keys(messages).sort()).toEqual(Object.keys(french).sort())
    for (const key of Object.keys(french)) {
      expect([key, ...marksOf(messages[key])]).toEqual([key, ...marksOf(french[key])])
    }
  })
})

it('serves the fonts and paintings its stylesheet names', () => {
  for (const file of [
    'fonts/kids/Grandstander-ExtraBold.woff2',
    'fonts/kids/Andika-Regular.woff2',
    'fonts/kids/Andika-Bold.woff2',
    'images/kids/banner.webp',
    'images/kids/dove.webp',
  ]) {
    expect(existsSync(new URL(`../../public/${file}`, import.meta.url))).toBe(true)
  }
})
