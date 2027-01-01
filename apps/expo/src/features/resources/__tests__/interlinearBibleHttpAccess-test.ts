import {
  createHttpInterlinearBibleResourceAdapter,
  createHybridInterlinearBibleResourceAdapter,
  isInterlinearTextMatch,
  type InterlinearBibleResourceAdapter,
} from '../interlinearBibleResourceAccess'
import { ResourceAccessError } from '../resourceAccessError'

jest.mock('../resourceAvailability', () => ({
  getRegisteredInterlinearAvailability: jest.fn(async () => ({ status: 'missing' })),
}))

jest.mock('~helpers/firebase', () => ({
  cdnUrl: (path: string) => `https://assets.example/${path}`,
}))

jest.mock('~helpers/interlinearBibleSidecar', () => ({
  getInterlinearSidecarAvailability: jest.fn(),
  loadInterlinearChapterTokens: jest.fn(),
}))

const resource = {
  kind: 'interlinear-index',
  versionId: 'BHG',
  datasetId: 'STEP',
  language: 'fr',
  revision: 'bhg-interlinear-fr-v1',
  textRevision: 'bhg-text-v1',
  textSha256: '1'.repeat(64),
}

const segment = {
  ordinal: 0,
  startOffset: 0,
  length: 8,
  transliteration: 'bereshit',
  lemma: 'רֵאשִׁית',
  morphology: 'HNcfsa',
  gloss: 'commencement',
  identities: [{ kind: 'strong' as const, code: 'H07225' }],
}

const token = {
  id: 7,
  ordinal: 0,
  startOffset: 0,
  length: 8,
  segments: [segment],
}

const jsonResponse = (value: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(value), {
      status,
      headers: { 'content-type': 'application/json' },
    })
  )

const unavailableAdapter = (): jest.Mocked<InterlinearBibleResourceAdapter> => ({
  getAvailability: jest.fn().mockResolvedValue({ status: 'missing' }),
  loadChapterTokens: jest.fn(),
  loadConcordanceCounts: jest.fn(),
  loadConcordancePage: jest.fn(),
})

const bibleChapterAdapter = {
  loadChapter: async () => ({
    status: 'available' as const,
    textRevision: resource.textRevision,
    textSha256: resource.textSha256,
    verses: [
      {
        Livre: 1,
        Chapitre: 1,
        Verset: 1,
        Texte: 'בְּרֵאשִׁית',
        TextRevision: resource.textRevision,
      },
    ],
  }),
  loadCoverage: async () => ({
    status: 'available' as const,
    coverage: {
      canon: { id: 'protestant-66', orderedBooks: [1] },
      versification: 'protestant-66',
      books: [1],
      chaptersByBook: { 1: [1] },
      verseCountByBookChapter: { '1-1': 1 },
    },
    textRevision: resource.textRevision,
    textSha256: resource.textSha256,
  }),
}

describe('interlinear Bible HTTP resource access', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('shares an in-flight availability lookup for the same locale', async () => {
    const offline = unavailableAdapter()
    const online = unavailableAdapter()
    let resolveOffline: ((value: { status: 'missing' }) => void) | undefined
    offline.getAvailability.mockImplementation(
      () => new Promise(resolve => (resolveOffline = resolve))
    )
    const hybrid = createHybridInterlinearBibleResourceAdapter({
      offline,
      online,
      remotelyReadableLocales: new Set(['fr', 'en']),
      isOnline: async () => false,
    })

    const first = hybrid.getAvailability('fr')
    const second = hybrid.getAvailability('fr')
    resolveOffline?.({ status: 'missing' })

    await expect(Promise.all([first, second])).resolves.toEqual([
      { status: 'missing' },
      { status: 'missing' },
    ])
    expect(offline.getAvailability).toHaveBeenCalledTimes(1)
  })

  it('reuses successful HTTP coverage checks until their availability TTL expires', async () => {
    let now = 0
    const fetcher = jest.fn((_url: string) =>
      jsonResponse({
        resource,
        books: [1],
        chaptersByBook: { 1: [1] },
        verseCountByBookChapter: { '1-1': 1 },
      })
    ) as jest.MockedFunction<typeof fetch>
    const loadCoverage = jest.fn(bibleChapterAdapter.loadCoverage)
    const online = createHttpInterlinearBibleResourceAdapter({
      baseUrl: 'http://localhost:8787',
      fetcher,
      isOnline: async () => true,
      bibleChapterAdapter: { ...bibleChapterAdapter, loadCoverage },
      availabilityStaleTimeMs: 1_000,
      now: () => now,
    })

    await online.getAvailability('fr')
    await online.getAvailability('fr')

    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(loadCoverage).toHaveBeenCalledTimes(1)

    now = 1_001
    await online.getAvailability('fr')

    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(loadCoverage).toHaveBeenCalledTimes(2)
  })

  it('loads an interlinear chapter over HTTP with zero Offline copy', async () => {
    const fetcher = jest.fn((url: string) =>
      url.endsWith('/coverage')
        ? jsonResponse({
            resource,
            books: [1],
            chaptersByBook: { 1: [1] },
            verseCountByBookChapter: { '1-1': 1 },
          })
        : jsonResponse({
            resource,
            book: 1,
            chapter: 1,
            verses: [{ number: 1, tokens: [token] }],
          })
    ) as jest.MockedFunction<typeof fetch>
    const online = createHttpInterlinearBibleResourceAdapter({
      baseUrl: 'http://localhost:8787',
      fetcher,
      isOnline: async () => true,
      bibleChapterAdapter,
    })
    const hybrid = createHybridInterlinearBibleResourceAdapter({
      offline: unavailableAdapter(),
      online,
      remotelyReadableLocales: new Set(['fr', 'en']),
      isOnline: async () => true,
    })

    await expect(hybrid.getAvailability('fr')).resolves.toMatchObject({
      status: 'available',
      locale: 'fr',
    })
    await expect(hybrid.loadChapterTokens('fr', { book: 1, chapter: 1 })).resolves.toEqual({
      tokensByVerse: { 1: [token] },
      textRevision: resource.textRevision,
      textSha256: resource.textSha256,
    })
  })

  it('names the text of its tokens and reads that text online whatever the reader holds', async () => {
    const warning = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    const staleBibleChapterAdapter = {
      loadChapter: async () => ({
        status: 'available' as const,
        textRevision: 'stale-bhg-text',
        textSha256: '0'.repeat(64),
        verses: [
          {
            Livre: 1,
            Chapitre: 1,
            Verset: 1,
            Texte: 'בְּרֵאשִׁית',
            TextRevision: 'stale-bhg-text',
          },
        ],
      }),
      loadCoverage: async () => ({
        status: 'available' as const,
        coverage: {
          canon: { id: 'protestant-66', orderedBooks: [1] },
          versification: 'protestant-66',
          books: [1],
          chaptersByBook: { 1: [1] },
          verseCountByBookChapter: { '1-1': 1 },
        },
        textRevision: 'stale-bhg-text',
        textSha256: '0'.repeat(64),
      }),
    }
    const publishedBibleChapterAdapter = {
      loadChapter: jest.fn(async () => ({
        status: 'available' as const,
        textRevision: resource.textRevision,
        textSha256: resource.textSha256,
        verses: [{ Livre: 1, Chapitre: 1, Verset: 1, Texte: 'בְּרֵאשִׁ֖ית' }],
      })),
    }
    const fetcher = jest.fn((url: string) =>
      url.endsWith('/coverage')
        ? jsonResponse({
            resource,
            books: [1],
            chaptersByBook: { 1: [1] },
            verseCountByBookChapter: { '1-1': 1 },
          })
        : jsonResponse({
            resource,
            book: 1,
            chapter: 1,
            verses: [{ number: 1, tokens: [token] }],
          })
    ) as jest.MockedFunction<typeof fetch>
    const online = createHttpInterlinearBibleResourceAdapter({
      baseUrl: 'http://localhost:8787',
      fetcher,
      isOnline: async () => true,
      bibleChapterAdapter: staleBibleChapterAdapter,
      baseChapterAdapter: publishedBibleChapterAdapter,
    })

    await expect(online.getAvailability('fr')).resolves.toMatchObject({ status: 'available' })
    const tokens = await online.loadChapterTokens('fr', { book: 1, chapter: 1 })
    expect(tokens).toEqual({
      tokensByVerse: { 1: [token] },
      textRevision: resource.textRevision,
      textSha256: resource.textSha256,
    })
    // The installed text is another revision: the tokens are never laid on it.
    expect(isInterlinearTextMatch(await staleBibleChapterAdapter.loadChapter(), tokens)).toBe(false)
    await expect(online.loadBaseChapter?.({ book: 1, chapter: 1 })).resolves.toMatchObject({
      status: 'available',
      textRevision: resource.textRevision,
    })
    expect(publishedBibleChapterAdapter.loadChapter).toHaveBeenCalledWith('BHG', 1, 1)
    expect(warning).toHaveBeenCalledWith(
      '[ResourceAccess] Recoverable integrity warning: interlinear-bible-coverage-revision-mismatch',
      expect.objectContaining({ locale: 'fr' })
    )
  })

  it('rejects interlinear responses for another language or chapter', async () => {
    const wrongLanguage = createHttpInterlinearBibleResourceAdapter({
      baseUrl: 'http://localhost:8787',
      fetcher: () =>
        jsonResponse({
          resource: { ...resource, language: 'en' },
          books: [1],
          chaptersByBook: { 1: [1] },
          verseCountByBookChapter: { '1-1': 1 },
        }),
      isOnline: async () => true,
      bibleChapterAdapter,
    })
    await expect(wrongLanguage.getAvailability('fr')).rejects.toMatchObject({
      code: 'INTEGRITY_FAILURE',
    })

    const wrongChapter = createHttpInterlinearBibleResourceAdapter({
      baseUrl: 'http://localhost:8787',
      fetcher: () =>
        jsonResponse({
          resource,
          book: 1,
          chapter: 2,
          verses: [{ number: 1, tokens: [token] }],
        }),
      isOnline: async () => true,
      bibleChapterAdapter,
    })
    await expect(
      wrongChapter.loadChapterTokens('fr', { book: 1, chapter: 1 })
    ).rejects.toMatchObject({ code: 'INTEGRITY_FAILURE' })
  })

  it('prefers installed SQLite and returns to HTTP after removal', async () => {
    const offline = unavailableAdapter()
    let installed = true
    offline.getAvailability.mockImplementation(async () =>
      installed
        ? { status: 'available', locale: 'fr', textRevision: resource.textRevision }
        : { status: 'missing' }
    )
    offline.loadChapterTokens.mockResolvedValue({
      tokensByVerse: { 1: [] },
      textRevision: resource.textRevision,
      textSha256: resource.textSha256,
    })
    const online = unavailableAdapter()
    online.getAvailability.mockResolvedValue({
      status: 'available',
      locale: 'fr',
      textRevision: resource.textRevision,
    })
    online.loadChapterTokens.mockResolvedValue({
      tokensByVerse: { 1: [token] },
      textRevision: resource.textRevision,
      textSha256: resource.textSha256,
    })
    const hybrid = createHybridInterlinearBibleResourceAdapter({
      offline,
      online,
      remotelyReadableLocales: new Set(['fr', 'en']),
      isOnline: async () => true,
    })

    await expect(hybrid.loadChapterTokens('fr', { book: 1, chapter: 1 })).resolves.toMatchObject({
      tokensByVerse: { 1: [] },
    })
    installed = false
    await expect(hybrid.loadChapterTokens('fr', { book: 1, chapter: 1 })).resolves.toMatchObject({
      tokensByVerse: { 1: [token] },
    })
  })

  it('reads the concordance of a word over HTTP, with the text of its verses', async () => {
    const urls: string[] = []
    const fetcher = jest.fn((url: string) => {
      urls.push(url)
      return url.includes('/counts')
        ? jsonResponse({ resource, counts: [{ book: 1, verseCount: 3 }] })
        : jsonResponse({
            resource,
            verses: [{ book: 1, chapter: 1, verse: 1, text: 'בְּרֵאשִׁית', tokens: [token] }],
            nextCursor: 'bhg:1',
          })
    }) as unknown as typeof fetch
    const online = createHttpInterlinearBibleResourceAdapter({
      baseUrl: 'http://localhost:8787',
      fetcher,
      isOnline: async () => true,
      bibleChapterAdapter,
    })

    await expect(online.loadConcordanceCounts('fr', 'H7225')).resolves.toEqual([
      { Livre: 1, versesCountByBook: 3 },
    ])
    await expect(online.loadConcordancePage('fr', 'H7225')).resolves.toEqual({
      occurrences: [{ Livre: 1, Chapitre: 1, Verset: 1, Texte: 'בְּרֵאשִׁית', tokens: [token] }],
      nextCursor: 'bhg:1',
    })
    await online.loadConcordancePage('fr', 'H2148v', { book: 19, limit: 60, cursor: 'bhg:1' })
    const word = 'http://localhost:8787/v1/interlinear-bibles/BHG/languages/fr/identities'
    expect(urls).toEqual([
      `${word}/H7225/counts`,
      `${word}/H7225/occurrences`,
      `${word}/H2148v/occurrences?book=19&limit=60&cursor=bhg%3A1`,
    ])
    await expect(online.loadConcordanceCounts('en', 'H7225')).rejects.toMatchObject({
      code: 'INTEGRITY_FAILURE',
    })
  })

  it('reads the concordance in the installed index, and online without one', async () => {
    const offline = unavailableAdapter()
    offline.getAvailability.mockResolvedValueOnce({
      status: 'available',
      locale: 'fr',
      textRevision: resource.textRevision,
    })
    offline.loadConcordanceCounts.mockResolvedValue([{ Livre: 1, versesCountByBook: 1 }])
    const online = unavailableAdapter()
    online.loadConcordanceCounts.mockResolvedValue([{ Livre: 1, versesCountByBook: 2 }])
    const hybrid = createHybridInterlinearBibleResourceAdapter({
      offline,
      online,
      remotelyReadableLocales: new Set(['fr', 'en']),
      isOnline: async () => true,
    })

    await expect(hybrid.loadConcordanceCounts('fr', 'H7225')).resolves.toEqual([
      { Livre: 1, versesCountByBook: 1 },
    ])
    await expect(hybrid.loadConcordanceCounts('fr', 'H7225')).resolves.toEqual([
      { Livre: 1, versesCountByBook: 2 },
    ])
  })

  it('recovers from a corrupt index through HTTP and keeps corruption actionable offline', async () => {
    const offline = unavailableAdapter()
    offline.getAvailability.mockResolvedValue({ status: 'corrupt', reason: 'integrity-check' })
    const online = unavailableAdapter()
    online.getAvailability.mockResolvedValue({
      status: 'available',
      locale: 'fr',
      textRevision: resource.textRevision,
    })
    online.loadChapterTokens.mockResolvedValue({
      tokensByVerse: { 1: [token] },
      textRevision: resource.textRevision,
      textSha256: resource.textSha256,
    })
    const hybrid = createHybridInterlinearBibleResourceAdapter({
      offline,
      online,
      remotelyReadableLocales: new Set(['fr', 'en']),
      isOnline: async () => true,
    })

    await expect(hybrid.loadChapterTokens('fr', { book: 1, chapter: 1 })).resolves.toMatchObject({
      tokensByVerse: { 1: [token] },
    })

    const offlineOnly = createHybridInterlinearBibleResourceAdapter({
      offline,
      online,
      remotelyReadableLocales: new Set(['fr', 'en']),
      isOnline: async () => false,
    })
    await expect(offlineOnly.loadChapterTokens('fr', { book: 1, chapter: 1 })).rejects.toEqual(
      new ResourceAccessError('INVALID_OFFLINE_COPY', [
        'acquire-offline-copy',
        'manage-offline-copies',
      ])
    )
  })

  it('recovers from an incompatible index through HTTP while keeping its BHG dependency', async () => {
    const offline = unavailableAdapter()
    offline.getAvailability.mockResolvedValue({ status: 'incompatible' })
    const online = unavailableAdapter()
    online.getAvailability.mockResolvedValue({
      status: 'available',
      locale: 'fr',
      textRevision: resource.textRevision,
    })
    online.loadChapterTokens.mockResolvedValue({
      tokensByVerse: { 1: [token] },
      textRevision: resource.textRevision,
      textSha256: resource.textSha256,
    })
    const hybrid = createHybridInterlinearBibleResourceAdapter({
      offline,
      online,
      remotelyReadableLocales: new Set(['fr', 'en']),
      isOnline: async () => true,
    })

    await expect(hybrid.getAvailability('fr')).resolves.toMatchObject({ status: 'available' })
    await expect(hybrid.loadChapterTokens('fr', { book: 1, chapter: 1 })).resolves.toMatchObject({
      tokensByVerse: { 1: [token] },
    })
  })

  it('keeps an incompatible installed BHG dependency instead of mixing revisions', async () => {
    const offline = unavailableAdapter()
    offline.getAvailability.mockResolvedValue({ status: 'base-incompatible' })
    const online = unavailableAdapter()
    const hybrid = createHybridInterlinearBibleResourceAdapter({
      offline,
      online,
      remotelyReadableLocales: new Set(['fr', 'en']),
      isOnline: async () => true,
    })

    await expect(hybrid.getAvailability('fr')).resolves.toEqual({ status: 'base-incompatible' })
    expect(online.getAvailability).not.toHaveBeenCalled()
  })

  it('maps not-found, temporary, malformed, and offline HTTP responses', async () => {
    const cases = [
      [404, { code: 'INTERLINEAR_CHAPTER_NOT_FOUND' }, 'NOT_FOUND'],
      [503, { code: 'INTERLINEAR_PUBLICATION_INACTIVE' }, 'TEMPORARY_UNAVAILABLE'],
      [200, { resource: {} }, 'INTEGRITY_FAILURE'],
    ] as const

    for (const [status, payload, code] of cases) {
      const adapter = createHttpInterlinearBibleResourceAdapter({
        baseUrl: 'http://localhost:8787',
        fetcher: () => jsonResponse(payload, status),
        isOnline: async () => true,
        bibleChapterAdapter,
      })
      await expect(adapter.loadChapterTokens('fr', { book: 1, chapter: 1 })).rejects.toMatchObject({
        code,
      })
    }

    const offlineAdapter = createHttpInterlinearBibleResourceAdapter({
      baseUrl: 'http://localhost:8787',
      fetcher: async () => {
        throw new TypeError('network')
      },
      isOnline: async () => false,
      bibleChapterAdapter,
    })
    await expect(
      offlineAdapter.loadChapterTokens('fr', { book: 1, chapter: 1 })
    ).rejects.toMatchObject({ code: 'NETWORK_OFFLINE' })
  })

  it('keeps HTTP diagnostics when an interlinear request is rate limited', async () => {
    const adapter = createHttpInterlinearBibleResourceAdapter({
      baseUrl: 'http://localhost:8787',
      fetcher: async () =>
        new Response(JSON.stringify({ code: 'RESOURCE_RATE_LIMITED' }), {
          status: 429,
          headers: {
            'content-type': 'application/json',
            'retry-after': '60',
            'x-request-id': 'request-123',
          },
        }),
      isOnline: async () => true,
      bibleChapterAdapter,
    })

    await expect(adapter.loadChapterTokens('fr', { book: 1, chapter: 1 })).rejects.toMatchObject({
      code: 'TEMPORARY_UNAVAILABLE',
      httpStatus: 429,
      requestId: 'request-123',
      retryAfterSeconds: 60,
      serverCode: 'RESOURCE_RATE_LIMITED',
      message:
        'TEMPORARY_UNAVAILABLE (HTTP 429, RESOURCE_RATE_LIMITED, requestId=request-123, retryAfter=60s)',
    })
  })
})
