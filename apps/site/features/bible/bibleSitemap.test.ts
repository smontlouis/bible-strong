import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readResource } from '../resources/resourceApi'
import { listBibleSitemapUrls } from './bibleSitemap'

vi.mock('../resources/resourceApi', () => ({ readResource: vi.fn() }))
vi.mock('../resources/keptLikeAPage', () => ({ keptLikeAPage: {} }))
vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      validator: () => builder,
      handler: (handle: (context: { data: unknown }) => unknown) => handle,
    }
    return builder
  },
  createIsomorphicFn: () => ({ server: () => ({ client: () => () => undefined }) }),
}))

// Jude, then Tobit as a deuterocanonical book, which has no introduction.
beforeEach(() => {
  vi.mocked(readResource).mockImplementation(async path => {
    const versionId = /^\/v1\/bibles\/([^/]+)\/coverage$/u.exec(path)?.[1]
    if (!versionId) return undefined as never
    return {
      resource: { kind: 'bible-text', versionId, revision: 'r1', textRevision: 'r1' },
      canon: { id: 'catholic', orderedBooks: [65, 67] },
      versification: 'bible-strong-default',
      books: [65, 67],
      chaptersByBook: { '65': [1], '67': [1, 2] },
      verseCountByBookChapter: {},
    } as never
  })
})

describe('Bible sitemaps', () => {
  it('open each book read as text on its introduction', async () => {
    const urls = await listBibleSitemapUrls('BCC1923', 'text')
    expect(urls.map(url => url.loc)).toEqual([
      'https://bible-strong.app/bible/bcc1923/jude/introduction',
      'https://bible-strong.app/bible/bcc1923/jude/1',
      'https://bible-strong.app/bible/bcc1923/tob/1',
      'https://bible-strong.app/bible/bcc1923/tob/2',
    ])
    expect(urls[0]?.alternates).toBeUndefined()
  })

  it('name the other language between the reference Bibles', async () => {
    const [introduction] = await listBibleSitemapUrls('LSG', 'text')
    expect(introduction).toEqual({
      loc: 'https://bible-strong.app/bible/lsg/jude/introduction',
      alternates: [
        { hrefLang: 'fr', href: 'https://bible-strong.app/bible/lsg/jude/introduction' },
        { hrefLang: 'en', href: 'https://bible-strong.app/bible/kjv/jude/introduction' },
      ],
    })
  })

  it('leave introductions out of the study readings', async () => {
    const urls = await listBibleSitemapUrls('LSG', 'strong')
    expect(urls.some(url => url.loc.endsWith('/introduction'))).toBe(false)
  })
})
