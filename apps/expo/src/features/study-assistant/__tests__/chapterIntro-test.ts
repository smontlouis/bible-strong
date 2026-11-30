import type { ChapterIntro } from '@bible-strong/ai-contract/chapter-intro'
import { fetchChapterIntro, introChapter, movementEnd, movementPlace } from '../chapterIntro'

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
    const result = await fetchChapterIntro(
      { book: 43, chapter: 1 },
      'fr',
      new AbortController().signal,
      {
        peek: true,
      }
    )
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
    const result = await fetchChapterIntro(
      { book: 43, chapter: 1 },
      'fr',
      new AbortController().signal,
      {
        peek: true,
      }
    )
    expect(result).toEqual({ status: 'sheet', sheet: intro, cached: true })
    expect(mockFetch).toHaveBeenCalledTimes(1)
  })
})

describe('the chapter an introduction is shown for', () => {
  it('is the org chapter holding most of the verses read', () => {
    // KJV Exodus 8:1-4 are org 7:26-29, its 28 other verses org 8.
    expect(introChapter(2, 8, 'KJV')).toEqual({ book: 2, chapter: 8 })
    expect(introChapter(2, 7, 'KJV')).toEqual({ book: 2, chapter: 7 })
    // KJV Isaiah 64:1 is org 63:19: org 64 is shown, never org 63 twice.
    expect(introChapter(23, 64, 'KJV')).toEqual({ book: 23, chapter: 64 })
    expect(introChapter(23, 63, 'KJV')).toEqual({ book: 23, chapter: 63 })
  })

  it('shows org Malachi 3 for KJV Malachi 4, which org numbers 3:19-24', () => {
    expect(introChapter(39, 4, 'KJV')).toEqual({ book: 39, chapter: 3 })
    expect(introChapter(39, 3, 'KJV')).toEqual({ book: 39, chapter: 3 })
  })

  it('is the chapter itself in a Bible numbered as org', () => {
    expect(introChapter(2, 8, 'LSG')).toEqual({ book: 2, chapter: 8 })
    expect(introChapter(39, 4, 'LSG')).toBeUndefined()
  })
})

describe('where a moment of an introduction begins and ends', () => {
  it('runs a moment of org Exodus 7 read in KJV chapter 8 to the end of org 7, KJV 8:4', () => {
    const target = { book: 2, chapter: 7 }
    const place = movementPlace(2, target, 26, 'KJV', 7)
    expect(place).toEqual({ chapter: 8, verse: 1, label: '8:1' })
    expect(movementEnd(2, target, place!, undefined, 'KJV')).toBe(4)
  })

  it('runs the last moment of org Exodus 8 to the end of KJV 8', () => {
    const target = { book: 2, chapter: 8 }
    const place = movementPlace(2, target, 1, 'KJV', 8)
    expect(place).toEqual({ chapter: 8, verse: 5, label: '5' })
    expect(movementEnd(2, target, place!, undefined, 'KJV')).toBe(32)
  })

  it('stops before the next moment in the same chapter, and at the chapter when it is in another', () => {
    const target = { book: 2, chapter: 7 }
    const first = movementPlace(2, target, 14, 'KJV', 7)!
    expect(movementEnd(2, target, first, { chapter: 7, verse: 20 }, 'KJV')).toBe(19)
    expect(movementEnd(2, target, first, { chapter: 8, verse: 1 }, 'KJV')).toBe(25)
    expect(
      movementEnd(43, { book: 43, chapter: 1 }, { chapter: 1, verse: 19 }, undefined, 'LSG')
    ).toBe(51)
  })
})
