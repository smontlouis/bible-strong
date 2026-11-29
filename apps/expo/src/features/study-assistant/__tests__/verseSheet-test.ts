import { parseVerseSheet } from '@bible-strong/ai-contract/verse-sheet'
import { decodeStudyIntent } from '~features/bible/readerIntent/study'
import { fetchVerseSheet, verseSheetLanguage, verseSheetRange } from '../verseSheet'

const mockFetch = jest.fn()
jest.mock('expo/fetch', () => ({ fetch: (...args: unknown[]) => mockFetch(...args) }))
jest.mock('~helpers/firebaseAuthRuntime', () => ({
  getCurrentAuthUser: () => ({ uid: 'reader', isAnonymous: false }),
}))
jest.mock('../assistantAuthHeaders', () => ({
  assistantAuthHeaders: async () => ({ Authorization: 'Bearer token' }),
}))
jest.mock('~redux/store', () => ({
  store: { getState: () => ({ user: { bible: { settings: {} } } }) },
}))
jest.mock('~helpers/bibleVersions', () => ({ versions: {} }))
jest.mock('~helpers/languageUtils', () => ({ getDefaultBibleVersion: () => 'LSG' }))
jest.mock('~helpers/strongBiblePublications', () => ({
  resolveStrongNavigationVersionId: () => 'LSG',
}))
jest.mock('~i18n', () => ({ getLanguage: () => 'fr' }))

const keys = (book: number, chapter: number, verses: number[]) =>
  verses.map(verse => `${book}-${chapter}-${verse}`)

const sheet = {
  version: 'verse-sheet-3',
  range: { book: 43, chapter: 3, start: 16, end: 16 },
  language: 'fr',
  bible: 'LSG',
  essential: 'Dieu aime le monde.',
  context: 'Jésus parle à Nicodème.',
  keywords: [
    {
      code: 'G0025',
      kind: 'strong',
      word: 'aimé',
      original: 'ἀγαπάω',
      transliteration: 'agapaō',
      gloss: 'aimer',
      note: 'Un amour qui donne.',
    },
  ],
  reflection: null,
  model: 'deepseek/deepseek-v4.1-flash-1017',
  createdAt: '2026-11-28T21:53:16.207Z',
}

describe('verseSheetRange', () => {
  it('names a verse of the Louis Segond in org as it is', () => {
    expect(verseSheetRange(keys(43, 3, [16]), 'LSG')).toEqual({
      book: 43,
      chapter: 3,
      start: 16,
      end: 16,
    })
  })

  it('covers scattered verses from the first to the last', () => {
    expect(verseSheetRange(keys(43, 3, [18, 16, 21]), 'LSG')).toEqual({
      book: 43,
      chapter: 3,
      start: 16,
      end: 21,
    })
  })

  it('reads an English numbering in org, so every Bible shares the sheet', () => {
    // KJV Malachi 4:1-6 is org Malachi 3:19-24.
    expect(verseSheetRange(keys(39, 4, [1, 6]), 'KJV')).toEqual({
      book: 39,
      chapter: 3,
      start: 19,
      end: 24,
    })
  })

  it('leaves a Psalm title out of the passage', () => {
    // LSG Psalm 51:1-6, whose first two verses are the title, is the passage of KJV 51:1-4.
    expect(verseSheetRange(keys(19, 51, [1, 2, 3, 4, 5, 6]), 'LSG')).toEqual({
      book: 19,
      chapter: 51,
      start: 3,
      end: 6,
    })
    expect(verseSheetRange(keys(19, 51, [1, 4]), 'KJV')).toEqual(
      verseSheetRange(keys(19, 51, [1, 6]), 'LSG')
    )
  })

  it('has no sheet for more than 15 verses, two chapters or a bad key', () => {
    expect(verseSheetRange(keys(43, 3, [1, 16]), 'LSG')).toBeUndefined()
    expect(verseSheetRange([...keys(43, 3, [36]), ...keys(43, 4, [1])], 'LSG')).toBeUndefined()
    expect(verseSheetRange(['43-3'], 'LSG')).toBeUndefined()
    expect(verseSheetRange([], 'LSG')).toBeUndefined()
  })

  it('writes the sheets in French and English only', () => {
    expect(verseSheetLanguage('fr')).toBe('fr')
    expect(verseSheetLanguage('en')).toBe('en')
    expect(verseSheetLanguage('es')).toBe('en')
  })
})

describe('parseVerseSheet', () => {
  it('reads a sheet of the service and refuses anything else', () => {
    expect(parseVerseSheet(sheet)).toEqual(sheet)
    expect(parseVerseSheet({ ...sheet, reflection: 'Que demandez-vous ?' }).reflection).toBe(
      'Que demandez-vous ?'
    )
    expect(() => parseVerseSheet({ ...sheet, essential: '' })).toThrow('INVALID_VERSE_SHEET')
    expect(() =>
      parseVerseSheet({ ...sheet, range: { book: 43, chapter: 3, start: 1, end: 20 } })
    ).toThrow('INVALID_VERSE_SHEET')
    expect(() =>
      parseVerseSheet({ ...sheet, keywords: [{ ...sheet.keywords[0], code: '<script>' }] })
    ).toThrow('INVALID_VERSE_SHEET')
  })
})

describe('fetchVerseSheet', () => {
  const json = (status: number, body: unknown) =>
    ({
      ok: status < 300,
      status,
      headers: { get: () => 'application/json' },
      json: async () => body,
    }) as unknown as Response
  /** A streamed answer cut in arbitrary pieces, as the network may deliver it. */
  const streamed = (events: unknown[]) => {
    const text = events.map(event => `data: ${JSON.stringify(event)}\n\n`).join('')
    const bytes = new TextEncoder().encode(text)
    const pieces = [bytes.slice(0, 7), bytes.slice(7, 40), bytes.slice(40)]
    return {
      ok: true,
      status: 200,
      headers: { get: () => 'text/event-stream; charset=utf-8' },
      body: {
        getReader: () => ({
          read: async () =>
            pieces.length
              ? { value: pieces.shift(), done: false }
              : { value: undefined, done: true },
          cancel: async () => {},
        }),
      },
    } as unknown as Response
  }
  const range = { book: 43, chapter: 3, start: 16, end: 16 }
  const previous = process.env.EXPO_PUBLIC_AI_API_URL
  beforeAll(() => {
    process.env.EXPO_PUBLIC_AI_API_URL = 'https://assistant.test'
  })
  afterAll(() => {
    process.env.EXPO_PUBLIC_AI_API_URL = previous
  })
  beforeEach(() => mockFetch.mockReset())

  it('asks for the org range and the language, and reads the sheet', async () => {
    mockFetch.mockResolvedValueOnce(json(200, { sheet, cached: true }))
    await expect(fetchVerseSheet(range, 'fr', new AbortController().signal)).resolves.toEqual({
      status: 'sheet',
      sheet,
      cached: true,
    })
    const [url, init] = mockFetch.mock.calls[0]
    expect(url).toBe('https://assistant.test/v1/study-assistant/verse-sheet')
    expect(JSON.parse(init.body)).toEqual({ ...range, language: 'fr', stream: true })
  })

  it('peeks at what is stored, without asking for any writing', async () => {
    mockFetch.mockResolvedValueOnce(json(200, { missing: true, writable: false }))
    await expect(
      fetchVerseSheet(range, 'fr', new AbortController().signal, { peek: true })
    ).resolves.toEqual({ status: 'missing', writable: false })
    expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({
      ...range,
      language: 'fr',
      peek: true,
    })
  })

  it('shows the text of a sheet being written, then the whole sheet', async () => {
    mockFetch.mockResolvedValueOnce(
      streamed([
        { type: 'draft', draft: { essential: 'Dieu' } },
        { type: 'draft', draft: null },
        { type: 'draft', draft: { essential: 'Dieu aime', context: 'Jésus', extra: 1 } },
        { type: 'sheet', sheet, cached: false },
      ])
    )
    const drafts: unknown[] = []
    await expect(
      fetchVerseSheet(range, 'fr', new AbortController().signal, {
        onDraft: draft => drafts.push(draft),
      })
    ).resolves.toEqual({ status: 'sheet', sheet, cached: false })
    expect(drafts).toEqual([
      { essential: 'Dieu' },
      null,
      { essential: 'Dieu aime', context: 'Jésus' },
    ])
    mockFetch.mockResolvedValueOnce(streamed([{ type: 'error', code: 'SHEET_REFUSED' }]))
    await expect(fetchVerseSheet(range, 'fr', new AbortController().signal)).resolves.toEqual({
      status: 'unavailable',
    })
    mockFetch.mockResolvedValueOnce(streamed([{ type: 'draft', draft: { essential: 'D' } }]))
    await expect(fetchVerseSheet(range, 'fr', new AbortController().signal)).rejects.toThrow(
      'SHEET_FAILED'
    )
  })

  it('turns the refusals into what the sheet shows', async () => {
    const answer = async (status: number, code: string) => {
      mockFetch.mockResolvedValueOnce(json(status, { code, requestId: 'r' }))
      return fetchVerseSheet(range, 'fr', new AbortController().signal)
    }
    await expect(answer(429, 'QUESTION_REQUIRED')).resolves.toEqual({ status: 'premium-required' })
    await expect(answer(403, 'EMAIL_VERIFICATION_REQUIRED')).resolves.toEqual({
      status: 'premium-required',
    })
    await expect(answer(422, 'SHEET_REFUSED')).resolves.toEqual({ status: 'unavailable' })
    await expect(answer(409, 'SHEET_IN_PROGRESS')).resolves.toEqual({ status: 'in-progress' })
    await expect(answer(429, 'DAILY_LIMIT')).resolves.toEqual({ status: 'daily-limit' })
    // An account without Premium and without questions left: the paywall too.
    mockFetch.mockResolvedValueOnce(
      json(429, {
        code: 'DAILY_LIMIT',
        quota: {
          kind: 'daily',
          sheets: { limit: 0, remaining: 0 },
          questions: { limit: 5, remaining: 0 },
          resetsAt: '2026-11-29T00:00:00.000Z',
        },
      })
    )
    await expect(fetchVerseSheet(range, 'fr', new AbortController().signal)).resolves.toEqual({
      status: 'premium-required',
    })
    await expect(answer(401, 'UNAUTHORIZED')).rejects.toThrow('SIGN_IN_REQUIRED')
    await expect(answer(502, 'SHEET_FAILED')).rejects.toThrow('SHEET_FAILED')
  })
})

describe('the reader intent', () => {
  it('opens the sheet of the focus, with nothing else to decode', () => {
    expect(decodeStudyIntent({ kind: 'open-verse-sheet' })).toEqual({ kind: 'open-verse-sheet' })
    expect(decodeStudyIntent({ kind: 'open-verse-sheet', range: 'x' })).toEqual({
      kind: 'open-verse-sheet',
    })
  })
})
