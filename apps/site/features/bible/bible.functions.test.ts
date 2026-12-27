import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readResource } from '../resources/resourceApi'
import { loadBiblePage } from './bible.functions'

vi.mock('../resources/resourceApi', () => ({ readResource: vi.fn() }))
vi.mock('../resources/keptLikeAPage', () => ({ keptLikeAPage: {} }))
vi.mock('../kids/kids.functions', () => ({ readKidsStoriesOfChapter: vi.fn(async () => []) }))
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

// Matthew 17 as a Bible that keeps the number of verse 21 and leaves it blank.
const TEXTS: Record<number, string> = {
  19: 'Then the disciples came to Jesus',
  20: 'He replied, “Because you have so little faith.”',
  21: '\n ',
  22: 'When they came together in Galilee',
  23: 'They will kill him',
}

const coverage = (versionId: string) => ({
  resource: { kind: 'bible-text', versionId, revision: 'r1', textRevision: 'r1' },
  canon: { id: 'protestant-66', orderedBooks: [40] },
  versification: 'bible-strong-default',
  books: [40],
  chaptersByBook: { '40': [17] },
  verseCountByBookChapter: { '40-17': 23 },
})

const chapter = (versionId: string) => ({
  resource: { versionId },
  book: 40,
  chapter: 17,
  verses: Object.entries(TEXTS).map(([number, text]) => ({
    number: Number(number),
    text,
    presentation: { startTags: [], layout: [], notes: [], headings: [] },
  })),
})

/** Every Bible reads Matthew 17 that way; what is read around the text does not exist. */
const stubResourceApi = () => {
  vi.mocked(readResource).mockImplementation(async path => {
    const [, versionId, document] = /^\/v1\/bibles\/([^/]+)\/(.+)$/u.exec(path) ?? []
    if (versionId && document === 'coverage') return coverage(versionId) as never
    if (versionId && document === 'books/40/chapters/17') return chapter(versionId) as never
    return undefined as never
  })
}

const load = (path: string) => loadBiblePage({ data: { path } })

// A single verse in each reading mode: the text, the Strong numbers, both interlinears.
const READING_MODES = [
  'niv/matt/17',
  'kjv/strong/matt/17',
  'kjv/reverse-interlinear/matt/17',
  'bhg/interlinear/en/matt/17',
]

beforeEach(() => {
  vi.mocked(readResource).mockReset()
  stubResourceApi()
})

describe('loadBiblePage', () => {
  it.each(READING_MODES)('has a page for a verse of %s that has text', async chapterPath => {
    expect(await load(`${chapterPath}/20`)).toMatchObject({ passage: { startVerse: 20 } })
  })

  it.each(READING_MODES)('has no page for a verse %s leaves blank', async chapterPath => {
    await expect(load(`${chapterPath}/21`)).rejects.toMatchObject({ isNotFound: true })
  })

  it.each(READING_MODES)('has no page for a verse %s does not number', async chapterPath => {
    await expect(load(`${chapterPath}/24`)).rejects.toMatchObject({ isNotFound: true })
  })

  it('still reads the chapter, which goes on past the blank verse without a link to it', async () => {
    const page = await load('niv/matt/17')

    expect(page.html).toContain('id="v20"')
    expect(page.html).toContain('id="v22"')
    expect(page.html).not.toContain('/bible/niv/matt/17/21')
  })

  it('leads the verse numbers of a Strong chapter to the verse pages read as text', async () => {
    const page = await load('kjv/strong/matt/17')

    expect(page.html).toContain('href="/bible/kjv/matt/17/20"')
    expect(page.html).not.toContain('/bible/kjv/strong/matt/17/20')
  })

  it('neither quotes a blank verse beside its neighbours nor leads to it', async () => {
    const before = await load('niv/matt/17/22')
    const after = await load('niv/matt/17/20')

    expect(before.study?.context.before.map(verse => verse.verse)).toEqual([20])
    expect(after.study?.context.after.map(verse => verse.verse)).toEqual([22])
    expect(after.study?.context.before.map(verse => verse.verse)).toEqual([19])
  })

  it('leads a note to the verse it cites, and to its place in the chapter for a range', async () => {
    vi.mocked(readResource).mockImplementation(async path => {
      const [, versionId, document] = /^\/v1\/bibles\/([^/]+)\/(.+)$/u.exec(path) ?? []
      if (versionId && document === 'coverage') return coverage(versionId) as never
      if (versionId && document === 'books/40/chapters/17') {
        const text = chapter(versionId)
        text.verses[1]!.presentation.notes = [
          {
            offset: 0,
            order: 0,
            markup: 'Voir <ref id="Matt.17.22-Matt.17.23">17.22-23</ref> et <ref id="Matt.17.19">17.19</ref>.',
          },
        ] as never[]
        return text as never
      }
      return undefined as never
    })
    const page = await load('niv/matt/17')

    expect(page.notes?.[0]?.html).toContain('<a href="/bible/niv/matt/17#v22">17.22-23</a>')
    expect(page.notes?.[0]?.html).toContain('<a href="/bible/niv/matt/17/19">17.19</a>')
  })

  it('still reads a range of verses that holds a blank one', async () => {
    expect(await load('niv/matt/17/20-22')).toMatchObject({
      passage: { startVerse: 20, endVerse: 22 },
    })
  })

  it('renders a verse page from the verse study of the Resource API, in four reads', async () => {
    // What is read around Matthew 17:20, by its own routes and gathered in the verse study.
    const around = (path: string, query: Record<string, unknown> = {}): unknown => {
      // The other Bibles, chapter by chapter, in one read.
      if (path === '/v1/bibles/chapters') {
        return { chapters: String(query.versions).split(',').map(chapter) }
      }
      if (path === '/v1/cross-references/fr/verses/40-17-20') return { references: ['40-17-22'] }
      if (path === '/v1/naves/en/verses/40-17-20/topics') {
        return { verseTopics: [{ normalizedName: 'faith', name: 'Faith' }], chapterTopics: [] }
      }
      if (path === '/v1/bibles/NIV/verses') {
        return { verses: [{ book: 40, chapter: 17, number: 22, text: TEXTS[22] }] }
      }
      return undefined
    }
    const answer = (study: boolean) =>
      vi.mocked(readResource).mockImplementation(async (path, query) => {
        const [, versionId, document] = /^\/v1\/bibles\/([^/]+)\/(.+)$/u.exec(path) ?? []
        if (versionId && document === 'coverage') return coverage(versionId) as never
        if (versionId && document === 'books/40/chapters/17') return chapter(versionId) as never
        if (study && path === '/v1/verse-studies/en/40-17-20') {
          return {
            verseKey: '40-17-20',
            language: 'en',
            words: { versionId: 'KJV', spans: [], entries: [] },
            crossReferences: ['40-17-22'],
            commentaries: [],
            topics: [{ normalizedName: 'faith', name: 'Faith' }],
            dictionary: [],
            entities: [],
          } as never
        }
        return around(path, query) as never
      })

    answer(false)
    const own = await load('niv/matt/17/20')
    vi.mocked(readResource).mockReset()
    answer(true)
    const shared = await load('niv/matt/17/20')

    expect(shared).toEqual(own)
    expect(shared.study?.crossReferences.map(quote => quote.path)).toEqual(['/bible/niv/matt/17/22'])
    expect(shared.study?.topics.map(topic => topic.name)).toEqual(['Faith'])
    // The coverages are kept by the server instance for an hour; the page reads the rest.
    expect(
      vi
        .mocked(readResource)
        .mock.calls.map(([path]) => path)
        .filter(path => !path.endsWith('/coverage'))
        .sort()
    ).toEqual([
      '/v1/bibles/NIV/books/40/chapters/17',
      '/v1/bibles/NIV/verses',
      '/v1/bibles/chapters',
      '/v1/verse-studies/en/40-17-20',
    ])
  })
})
