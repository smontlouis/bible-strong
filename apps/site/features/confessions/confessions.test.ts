import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ConfessionsContent } from '@bible-strong/resource-domain/confessions'
import { CONTENT_LANGUAGES, type ContentLanguage } from '../resources/contentLanguages'

vi.mock('../resources/keptLikeAPage', () => ({ keptLikeAPage: {} }))
// A server function is its handler here: the tests call it as the route does.
vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      validator: () => builder,
      handler: (handle: (context: { data: unknown }) => unknown) => handle,
    }
    return builder
  },
}))

import {
  listConfessionsPages,
  loadComparePage,
  loadConfessionsHomePage,
  loadDoctrinePage,
  loadTraditionPage,
} from './confessions.functions'
import { confessionsSlug } from './confessionsAddresses'
import {
  buildCompareHead,
  buildConfessionsHomeHead,
  buildDoctrineHead,
  buildTraditionHead,
} from './confessionsHead'
import { readReferences } from './confessionsReferences'
import { isConfessionsLanguageIndexed, validateCompareSearch } from './confessionsRoutes'
import { listConfessionsSitemapUrls } from './confessionsSitemap'
import { CONFESSIONS_MESSAGES } from './messages'

/** The files of the application, which are those of the media host. */
const textOf = (language: string) =>
  readFileSync(
    new URL(
      `../../../expo/src/features/confessions/content/confessions.${language}.json`,
      import.meta.url
    ),
    'utf8'
  )
const HASH = '0123456789ab'

beforeEach(() => {
  vi.stubGlobal('fetch', async (address: string) => {
    const path = address.replace(/^.*\/confessions\//u, '')
    if (path === 'catalog.json') {
      return Response.json({
        format: 'bible-strong-confessions-catalog',
        version: 1,
        languages: Object.fromEntries(CONTENT_LANGUAGES.map(language => [language, { hash: HASH }])),
      })
    }
    return new Response(textOf(path.slice(0, 2)))
  })
})

const robotsOf = (head: { meta: object[] }) =>
  (head.meta as { name?: string; content?: string }[]).find(({ name }) => name === 'robots')
    ?.content
const linksOf = (head: { links: { rel: string; hrefLang?: string; href: string }[] }, rel: string) =>
  head.links.filter(link => link.rel === rel)

describe('the references', () => {
  const read = (language: ContentLanguage, written: string, english: string) =>
    readReferences(language, written, english).map(({ label, path }) => [label, path])

  it('opens each one in the Bible of the page', () => {
    expect(read('fr', 'Actes 16.15, 33 ; Jude 14–15', 'Acts 16:15, 33; Jude 14–15')).toEqual([
      ['Actes 16.15, 33', '/bible/lsg/acts/16/15-33'],
      ['Jude 14–15', '/bible/lsg/jude/1/14-15'],
    ])
    expect(read('en', 'John 20:30–31; 21:25', 'John 20:30–31; 21:25')).toEqual([
      ['John 20:30–31', '/bible/kjv/john/20/30-31'],
      ['21:25', '/bible/kjv/john/21/25'],
    ])
    expect(read('en', 'Romans 12:17–13:7; Genesis 1–2', 'Romans 12:17–13:7; Genesis 1–2')).toEqual([
      ['Romans 12:17–13:7', '/bible/kjv/rom/12'],
      ['Genesis 1–2', '/bible/kjv/gen/1'],
    ])
  })

  it('writes the numbers of the Bible it opens', () => {
    expect(read('en', 'Isaiah 9:5', 'Isaiah 9:5')).toEqual([['Isaiah 9:6', '/bible/kjv/isa/9/6']])
    expect(read('fr', 'Ésaïe 9.5', 'Isaiah 9:5')).toEqual([['Ésaïe 9.5', '/bible/lsg/isa/9/5']])
    expect(read('de', 'Psalm 51,7', 'Psalm 51:7')).toEqual([['Psalm 51,5', '/bible/luth1912/ps/51/5']])
    expect(read('fr', 'Joël 2.28–29', 'Joel 2:28–29')).toEqual([
      ['Joël 3.1–2', '/bible/lsg/joel/3/1-2'],
    ])
  })

  it('prints a book the site does not read without a link', () => {
    expect(read('en', '2 Maccabees 12:43–46', '2 Maccabees 12:43–46')).toEqual([
      ['2 Maccabees 12:43–46', undefined],
    ])
  })
})

describe('the pages', () => {
  it.each(CONTENT_LANGUAGES)('are all there in %s, every reference but one linked', async language => {
    const content = JSON.parse(textOf(language)) as ConfessionsContent
    const home = await loadConfessionsHomePage({ data: { language } })
    expect(home.groups.flatMap(({ doctrines }) => doctrines)).toHaveLength(34)
    expect(home.traditions).toHaveLength(11)

    const unlinked: string[] = []
    for (const { id } of content.doctrines) {
      const slug = confessionsSlug(language, 'doctrines', id)
      const page = await loadDoctrinePage({ data: { language, slug } })
      expect(page.id).toBe(id)
      expect(page.path).toBe(page.languagePaths[language])
      expect(page.positions.length).toBeGreaterThan(1)
      const references = [...page.passages.flatMap(item => item.references), ...page.otherVerses]
      unlinked.push(...references.filter(({ path }) => !path).map(({ label }) => label))
      expect(robotsOf(buildDoctrineHead(page))).toBe(
        isConfessionsLanguageIndexed(language) ? undefined : 'noindex, follow'
      )
    }
    expect(unlinked).toHaveLength(1)

    for (const { id } of content.traditions) {
      const slug = confessionsSlug(language, 'traditions', id)
      const page = await loadTraditionPage({ data: { language, slug } })
      expect(page.id).toBe(id)
      expect(page.own.length + page.shared.length).toBeGreaterThan(25)
      expect(page.closest).toHaveLength(3)
    }
  })

  it('answers not found to an unknown word', async () => {
    await expect(loadDoctrinePage({ data: { language: 'fr', slug: 'inconnue' } })).rejects.toEqual(
      expect.objectContaining({ isNotFound: true })
    )
  })

  it('compares two traditions, or shows every pair', async () => {
    const pair = await loadComparePage({ data: { language: 'en', a: 'cat', b: 'orth' } })
    const { same, different } = pair.comparison!
    const table = (await loadComparePage({ data: { language: 'en' } })).table
    expect(table[0]!.cells[1]).toMatchObject({
      same: same.length,
      compared: same.length + different.length,
    })
    expect(table[0]!.cells[0]).toBeNull()
    expect((await loadComparePage({ data: { language: 'en', a: 'cat', b: 'cat' } })).comparison).toBe(
      undefined
    )
    expect(validateCompareSearch({ a: 'cat', b: 'nobody', c: '1' })).toEqual({ a: 'cat' })
  })
})

describe('what the search engines are told', () => {
  it('names French and English as each other’s alternates, and no other language', async () => {
    const french = buildConfessionsHomeHead(await loadConfessionsHomePage({ data: { language: 'fr' } }))
    expect(robotsOf(french)).toBeUndefined()
    expect(linksOf(french, 'alternate').map(({ hrefLang }) => hrefLang)).toEqual([
      'fr',
      'en',
      'x-default',
    ])
    const german = buildConfessionsHomeHead(await loadConfessionsHomePage({ data: { language: 'de' } }))
    expect(robotsOf(german)).toBe('noindex, follow')
    expect(linksOf(german, 'alternate')).toEqual([])
  })

  it('asks what a tradition believes in the words of the language', async () => {
    const titleOf = async (language: ContentLanguage, id: string) => {
      const slug = confessionsSlug(language, 'traditions', id)
      const head = buildTraditionHead(await loadTraditionPage({ data: { language, slug } }))
      return (head.meta[0] as { title: string }).title
    }
    expect(await titleOf('fr', 'cat')).toMatch(/^Que croient les catholiques/u)
    expect(await titleOf('fr', 'tj')).toMatch(/^Que croient les Témoins de Jéhovah/u)
    expect(await titleOf('en', 'cat')).toMatch(/^What Do Catholics Believe/u)
  })

  it('offers the bare comparison, not each pair', async () => {
    const headOf = async (pair: { a?: string; b?: string }) =>
      buildCompareHead(await loadComparePage({ data: { language: 'fr', ...pair } }))
    expect(robotsOf(await headOf({}))).toBeUndefined()
    expect(robotsOf(await headOf({ a: 'cat', b: 'orth' }))).toBe('noindex, follow')
  })

  it('lists the pages of the indexed languages', async () => {
    const urls = await listConfessionsSitemapUrls()
    expect(await listConfessionsPages()).toHaveLength(45)
    expect(urls).toHaveLength(47 * 2)
    expect(new Set(urls.map(({ loc }) => loc)).size).toBe(urls.length)
  })
})

it.each(CONTENT_LANGUAGES)('says everything in %s, with the marks the pages fill', language => {
  const marks = (value: unknown) =>
    JSON.stringify(value).match(/\{(?:doctrines|traditions|title|question|name|description|count|total|share|source|sources|same|compared|page|url)\}/gu)?.sort()
  expect(Object.keys(CONFESSIONS_MESSAGES[language])).toEqual(Object.keys(CONFESSIONS_MESSAGES.en))
  expect(marks(CONFESSIONS_MESSAGES[language])).toEqual(marks(CONFESSIONS_MESSAGES.en))
})
