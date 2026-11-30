import type { ChapterIntro } from '@bible-strong/ai-contract/chapter-intro'
import { fetchChapterIntro } from '../chapterIntro'

const mockFetch = jest.fn()
const mockInstalled = jest.fn()
jest.mock('expo/fetch', () => ({ fetch: (...args: unknown[]) => mockFetch(...args) }))
jest.mock('~features/resources/chapterIntroductionsLocal', () => ({
  loadInstalledChapterIntro: (...args: unknown[]) => mockInstalled(...args),
}))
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

const intro: ChapterIntro = {
  version: 'chapter-intro-1',
  book: 43,
  chapter: 1,
  language: 'fr',
  bible: 'LSG',
  before: 'Le chapitre ouvre l’Évangile.',
  movements: [{ start: 1, title: 'La Parole', summary: 'Au commencement était la Parole.' }],
  notice: [{ text: 'Le mot Parole.', keyword: null }],
  reflection: null,
  model: 'anthropic/claude-sonnet-5-5',
  createdAt: '2026-11-29T00:00:00.000Z',
}

describe("Strobi's chapter introduction", () => {
  beforeEach(() => {
    process.env.EXPO_PUBLIC_AI_API_URL = 'https://assistant.test'
    mockFetch.mockReset()
    mockInstalled.mockReset()
  })

  it('is read from the installed copy without asking the assistant (ADR-0122)', async () => {
    mockInstalled.mockResolvedValue(intro)
    const result = await fetchChapterIntro({ book: 43, chapter: 1 }, 'fr', new AbortController().signal, {
      peek: true,
    })
    expect(result).toEqual({ status: 'sheet', sheet: intro, cached: true })
    expect(mockInstalled).toHaveBeenCalledWith(43, 1, 'fr')
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('asks the assistant when no copy holds it', async () => {
    mockInstalled.mockResolvedValue(null)
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      json: async () => ({ intro, cached: true }),
    })
    const result = await fetchChapterIntro({ book: 43, chapter: 1 }, 'fr', new AbortController().signal, {
      peek: true,
    })
    expect(result).toEqual({ status: 'sheet', sheet: intro, cached: true })
    expect(mockFetch).toHaveBeenCalledTimes(1)
  })
})
