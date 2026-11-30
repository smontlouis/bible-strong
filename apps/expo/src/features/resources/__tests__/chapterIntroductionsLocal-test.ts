/* eslint-disable import/first */
jest.mock('~helpers/databases', () => ({
  getChapterIntroductionsDbPath: () =>
    'file:///documents/SQLite/shared/chapter-introductions.sqlite',
}))
jest.mock('~helpers/sqlite', () => ({ openSQLiteDatabase: jest.fn() }))
jest.mock('../resourceAvailability', () => ({
  offlineResourceRegistry: { getAvailability: jest.fn(), markCorrupt: jest.fn() },
}))

import { openSQLiteDatabase } from '~helpers/sqlite'
import { offlineResourceRegistry } from '../resourceAvailability'
import { loadInstalledChapterIntro } from '../chapterIntroductionsLocal'

const intro = {
  version: 'chapter-intro-1',
  book: 64,
  chapter: 1,
  language: 'fr',
  bible: 'LSG',
  before: 'Le billet ouvre sur un vœu.',
  movements: [{ start: 1, title: 'Le vœu', summary: 'L’ancien salue Gaïus.' }],
  notice: [{ text: 'Le mot vérité.', keyword: null }],
  reflection: null,
  model: 'anthropic/claude-sonnet-5-5',
  createdAt: '2026-11-29T00:00:00.000Z',
}

const mockOpen = jest.mocked(openSQLiteDatabase)
const mockAvailability = jest.mocked(offlineResourceRegistry.getAvailability)
const mockMarkCorrupt = jest.mocked(offlineResourceRegistry.markCorrupt)

const database = (getFirstAsync: () => Promise<unknown>) => {
  const value = { getFirstAsync: jest.fn(getFirstAsync), closeAsync: jest.fn(async () => {}) }
  mockOpen.mockResolvedValue(value as never)
  return value
}

describe('loadInstalledChapterIntro', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockAvailability.mockResolvedValue({ status: 'available' } as never)
  })

  it('reads the introduction of the chapter from the installed copy', async () => {
    const opened = database(async () => ({ document: JSON.stringify(intro) }))

    await expect(loadInstalledChapterIntro(64, 1, 'fr')).resolves.toMatchObject({
      book: 64,
      chapter: 1,
      before: intro.before,
    })
    expect(mockOpen).toHaveBeenCalledWith(
      'chapter-introductions.sqlite',
      { useNewConnection: true },
      'file:///documents/SQLite/shared'
    )
    expect(opened.getFirstAsync).toHaveBeenCalledWith(
      'SELECT document FROM chapter_introductions WHERE book = ? AND chapter = ? AND language = ?',
      [64, 1, 'fr']
    )
    expect(opened.closeAsync).toHaveBeenCalled()
    expect(mockMarkCorrupt).not.toHaveBeenCalled()
  })

  it('answers null without opening anything when no copy is installed', async () => {
    mockAvailability.mockResolvedValue({ status: 'missing' } as never)

    await expect(loadInstalledChapterIntro(64, 1, 'fr')).resolves.toBeNull()
    expect(mockOpen).not.toHaveBeenCalled()
  })

  it('answers null for a chapter the copy does not hold', async () => {
    database(async () => null)

    await expect(loadInstalledChapterIntro(64, 1, 'fr')).resolves.toBeNull()
    expect(mockMarkCorrupt).not.toHaveBeenCalled()
  })

  it('keeps a copy whose document this build cannot decode', async () => {
    const opened = database(async () => ({
      document: JSON.stringify({ ...intro, movements: 'a later format' }),
    }))

    await expect(loadInstalledChapterIntro(64, 1, 'fr')).resolves.toBeNull()
    expect(opened.closeAsync).toHaveBeenCalled()
    expect(mockMarkCorrupt).not.toHaveBeenCalled()
  })

  it('keeps a copy that cannot be opened or read right now', async () => {
    mockOpen.mockRejectedValueOnce(new Error('database is locked'))
    await expect(loadInstalledChapterIntro(64, 1, 'fr')).resolves.toBeNull()

    database(async () => {
      throw new Error(
        "Call to function 'NativeStatement.finalizeAsync' has been rejected. → Caused by: database is locked"
      )
    })
    await expect(loadInstalledChapterIntro(64, 1, 'fr')).resolves.toBeNull()
    expect(mockMarkCorrupt).not.toHaveBeenCalled()
  })

  it('marks a copy SQLite cannot read corrupt, and still answers null', async () => {
    const opened = database(async () => {
      throw new Error('database disk image is malformed')
    })

    await expect(loadInstalledChapterIntro(64, 1, 'fr')).resolves.toBeNull()
    expect(mockMarkCorrupt).toHaveBeenCalledWith({ kind: 'chapter-introductions' })
    expect(opened.closeAsync).toHaveBeenCalled()
  })
})
