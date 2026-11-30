import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readAtlasPortraitCatalog } from '../atlas/atlas.functions'
import { readResource } from '../resources/resourceApi'
import { readTimelinePaintings } from '../timeline/timelinePaintings'
import { johnIntroduction } from './bibleIntroduction.fixture'
import { loadBibleIntroductionPage } from './bibleIntroduction.functions'

vi.mock('../resources/resourceApi', () => ({ readResource: vi.fn() }))
vi.mock('../resources/keptLikeAPage', () => ({ keptLikeAPage: {} }))
vi.mock('../atlas/atlas.functions', () => ({ readAtlasPortraitCatalog: vi.fn() }))
vi.mock('../timeline/timelinePaintings', async importOriginal => ({
  ...(await importOriginal<typeof import('../timeline/timelinePaintings')>()),
  readTimelinePaintings: vi.fn(),
}))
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

const coverage = (versionId: string, books: number[]) => ({
  resource: { kind: 'bible-text', versionId, revision: 'r1', textRevision: 'r1' },
  canon: { id: 'protestant-66', orderedBooks: Array.from({ length: 66 }, (_, index) => index + 1) },
  versification: 'bible-strong-default',
  books,
  chaptersByBook: Object.fromEntries(
    books.map(book => [
      String(book),
      // Joel has three chapters in the KJV, four in the pivot numbering.
      Array.from({ length: book === 29 ? 3 : 21 }, (_, index) => index + 1),
    ])
  ),
  verseCountByBookChapter: {},
})

// Every version here carries the New Testament, but the Septuagint, which carries the Old.
const COVERAGE_BOOKS: Record<string, number[]> = {
  LSG: [40, 41, 42, 43, 44],
  KJV: [29, 40, 41, 42, 43, 44],
  S21: [40, 41, 42, 43, 44],
  LXX: [1, 2],
}

const requests: { path: string; query?: Record<string, unknown> }[] = []

const stubResourceApi = ({ verses = true }: { verses?: boolean } = {}) => {
  vi.mocked(readResource).mockImplementation(async (path, query) => {
    requests.push({ path, query })
    const coverageMatch = /^\/v1\/bibles\/([^/]+)\/coverage$/u.exec(path)
    if (coverageMatch) {
      const books = COVERAGE_BOOKS[coverageMatch[1]!]
      return (books ? coverage(coverageMatch[1]!, books) : undefined) as never
    }
    const introductionMatch = /^\/v1\/book-introductions\/(fr|en)\/(\d+)$/u.exec(path)
    if (introductionMatch) {
      const [, language, book] = introductionMatch
      if (book === '29') {
        return {
          book: 29,
          language,
          revision: 'book-introductions-r1',
          introduction: johnIntroduction({
            book: 29,
            language: language as 'fr' | 'en',
            outline: [
              { start: { chapter: 1, verse: 1 }, title: 'Locusts', summary: 'A plague.' },
              { start: { chapter: 3, verse: 1 }, title: 'The Spirit', summary: 'Poured out.' },
              { start: { chapter: 4, verse: 1 }, title: 'The nations', summary: 'Judged.' },
            ],
            why: { short: 'Why', text: 'To return.', setting: 'A plague.', quote: { chapter: 3, start: 1, end: 2 } },
            events: [],
            genre: undefined,
          }),
        } as never
      }
      if (book !== '43') return undefined as never
      return {
        book: 43,
        language,
        revision: 'book-introductions-r1',
        introduction: johnIntroduction({ language: language as 'fr' | 'en' }),
      } as never
    }
    const versesMatch = /^\/v1\/bibles\/([^/]+)\/verses$/u.exec(path)
    if (versesMatch) {
      if (!verses) throw new Error('Resource API responded 503')
      return {
        resource: { versionId: versesMatch[1] },
        verses: [{ book: 43, chapter: 20, number: 31, text: ' Mais ces choses\n ont été écrites. ' }],
      } as never
    }
    return undefined as never
  })
}

const load = (path: string) => loadBibleIntroductionPage({ data: { path } })

beforeEach(() => {
  requests.length = 0
  vi.mocked(readResource).mockReset()
  stubResourceApi()
  vi.mocked(readAtlasPortraitCatalog).mockResolvedValue({
    entities: { 'Jesus@Isa.7.14-Rev': { hash: 'abcdef12', roles: [], stages: [] } },
    series: [],
    roles: {},
  })
  vi.mocked(readTimelinePaintings).mockResolvedValue({
    'washing-the-disciples-feet': { hash: '0123456789', documents: [] },
  })
})

describe('loadBibleIntroductionPage', () => {
  it('reads the introduction in the language of the version', async () => {
    const page = await load('lsg/john/introduction')
    expect(page).toMatchObject({ kind: 'introduction', versionId: 'LSG', language: 'fr', book: 43 })
    expect(requests.map(request => request.path)).toContain('/v1/book-introductions/fr/43')
    expect((await load('kjv/john/introduction')).language).toBe('en')
    expect(requests.map(request => request.path)).toContain('/v1/book-introductions/en/43')
  })

  it('resolves the pictures from the published catalogs', async () => {
    const page = await load('lsg/john/introduction')
    expect(page.people[0]?.picture).toBe(
      'https://media.bible-strong.app/entity-images/Jesus%40Isa.7.14-Rev/abcdef12/w256.webp'
    )
    expect(page.people[1]?.picture).toMatch(/\/entity-avatars\/male-[1-5]\.webp$/)
    expect(page.incomplete).toBeUndefined()
    expect(page.hero?.picture.src).toBe(
      'https://media.bible-strong.app/timeline-paintings/washing-the-disciples-feet/0123456789/w1254.webp'
    )
  })

  it('quotes the book’s own words in the Bible being read', async () => {
    const page = await load('lsg/john/introduction')
    expect(page.why.quote).toEqual({
      text: 'Mais ces choses ont été écrites.',
      reference: 'Jean 20:31 (LSG)',
      path: '/bible/lsg/john/20/31',
    })
    expect(requests).toContainEqual({
      path: '/v1/bibles/LSG/verses',
      query: { references: '43-20-31' },
    })
  })

  it('follows the numbering of the version being read', async () => {
    const page = await load('kjv/joel/introduction')
    expect(page.outline.map(stage => [stage.range, stage.path])).toEqual([
      ['1–2', '/bible/kjv/joel/1'],
      ['2', '/bible/kjv/joel/2#v28'],
      ['3', '/bible/kjv/joel/3'],
    ])
    expect(page.why.quote?.reference).toBe('Joel 2:28-29 (KJV)')
    expect(requests).toContainEqual({
      path: '/v1/bibles/KJV/verses',
      query: { references: '29-2-28,29-2-29' },
    })
  })

  it('quotes a Bible in another language than the page’s from the reference Bible', async () => {
    COVERAGE_BOOKS.BHG = [43]
    try {
      const page = await load('bhg/john/introduction')
      expect(page.language).toBe('fr')
      expect(page.why.quote?.reference).toBe('Jean 20:31 (LSG)')
      expect(page.why.quote?.path).toBeUndefined()
    } finally {
      delete COVERAGE_BOOKS.BHG
    }
  })

  it('shows the page without a part it could not read, and says so', async () => {
    stubResourceApi({ verses: false })
    vi.mocked(readAtlasPortraitCatalog).mockRejectedValue(new Error('unreachable'))
    const page = await load('s21/john/introduction')
    expect(page.why.quote).toBeUndefined()
    expect(page.people[0]?.picture).toMatch(/\/entity-avatars\/male-[1-5]\.webp$/)
    expect(page.incomplete).toBe(true)
  })

  it('has no page for a book the version does not carry, or that has no introduction', async () => {
    await expect(load('lxx/john/introduction')).rejects.toMatchObject({ isNotFound: true })
    await expect(load('lsg/acts/introduction')).rejects.toMatchObject({ isNotFound: true })
    await expect(load('lsg/john/1')).rejects.toMatchObject({ isNotFound: true })
  })

  it('fails when the Resource API fails, rather than answering that the page does not exist', async () => {
    vi.mocked(readResource).mockRejectedValue(new Error('Resource API responded 500'))
    await expect(load('niv/john/introduction')).rejects.toThrow('500')
  })
})
