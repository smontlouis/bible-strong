/* eslint-disable import/first */
jest.mock('~helpers/databases', () => ({
  getBookIntroductionsDbPath: () => 'file:///documents/SQLite/shared/book-introductions.sqlite',
}))
jest.mock('~helpers/sqlite', () => ({ openSQLiteDatabase: jest.fn() }))
jest.mock('../resourceAvailability', () => ({
  offlineResourceRegistry: { getAvailability: jest.fn(), markCorrupt: jest.fn() },
}))

import { openSQLiteDatabase } from '~helpers/sqlite'
import { offlineResourceRegistry } from '../resourceAvailability'
import { createHybridBookIntroductionsAccess } from '../bookIntroductionsAccess'
import { localBookIntroductionsAccess } from '../bookIntroductionsLocal'

const introduction = {
  version: 'book-intro-1',
  book: 64,
  language: 'fr',
  lead: 'Un court billet.',
  who: { short: 'L’ancien', text: 'L’auteur se nomme l’ancien.', note: null, views: null },
  forWhom: { short: 'Gaïus', text: 'Un ami fidèle.' },
  when: {
    short: 'Fin du Ier siècle',
    story: 'Une situation.',
    views: [{ claim: 'Vers 90 apr. J.-C.', detail: 'Par la tradition.' }],
  },
  why: { short: 'L’accueil', text: 'Pour soutenir Gaïus.', setting: 'Des frères.', quote: null },
  outline: [{ start: { chapter: 1, verse: 1 }, title: 'Salut', summary: 'L’ancien salue Gaïus.' }],
  themes: [],
  people: [],
  places: [],
  events: [],
  writing: null,
  hero: null,
  reflection: null,
}

const mockOpen = jest.mocked(openSQLiteDatabase)
const mockMarkCorrupt = jest.mocked(offlineResourceRegistry.markCorrupt)

const database = (getFirstAsync: () => Promise<unknown>) => {
  const value = { getFirstAsync: jest.fn(getFirstAsync), closeAsync: jest.fn(async () => {}) }
  mockOpen.mockResolvedValue(value as never)
  return value
}

describe('localBookIntroductionsAccess', () => {
  beforeEach(() => jest.clearAllMocks())

  it('reads the introduction of a book from the installed copy', async () => {
    const opened = database(async () => ({ document: JSON.stringify(introduction) }))

    await expect(localBookIntroductionsAccess.load(64, 'fr')).resolves.toEqual(introduction)
    expect(opened.getFirstAsync).toHaveBeenCalledWith(
      'SELECT document FROM book_introductions WHERE book = ? AND language = ?',
      [64, 'fr']
    )
    expect(opened.closeAsync).toHaveBeenCalled()
  })

  it('keeps a copy whose document this build cannot decode, and lets the API answer', async () => {
    database(async () => ({ document: JSON.stringify({ ...introduction, lead: 42 }) }))
    const online = { load: jest.fn(async () => introduction) }
    const hybrid = createHybridBookIntroductionsAccess({
      offline: localBookIntroductionsAccess,
      online: online as never,
      isInstalled: async () => true,
    })

    await expect(hybrid.load(64, 'fr')).resolves.toEqual(introduction)
    expect(online.load).toHaveBeenCalledWith(64, 'fr', undefined)
    expect(mockMarkCorrupt).not.toHaveBeenCalled()
  })

  it('keeps a copy that is busy right now', async () => {
    database(async () => {
      throw new Error('database is locked')
    })

    await expect(localBookIntroductionsAccess.load(64, 'fr')).rejects.toThrow('database is locked')
    expect(mockMarkCorrupt).not.toHaveBeenCalled()
  })

  it('marks a copy SQLite cannot read corrupt', async () => {
    database(async () => {
      throw new Error(
        "Call to function 'NativeStatement.runAsync' has been rejected. → Caused by: file is not a database"
      )
    })

    await expect(localBookIntroductionsAccess.load(64, 'fr')).rejects.toThrow()
    expect(mockMarkCorrupt).toHaveBeenCalledWith({ kind: 'book-introductions' })
  })
})
