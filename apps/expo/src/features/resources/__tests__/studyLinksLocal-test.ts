/* eslint-disable import/first */
jest.mock('~helpers/databases', () => ({
  getStudyLinksDbPath: () => 'file:///documents/SQLite/shared/study-links.sqlite',
}))
jest.mock('~helpers/sqlite', () => ({ openSQLiteDatabase: jest.fn() }))
jest.mock('../resourceAvailability', () => ({
  offlineResourceRegistry: { getAvailability: jest.fn(), markCorrupt: jest.fn() },
}))

import { openSQLiteDatabase } from '~helpers/sqlite'
import { offlineResourceRegistry } from '../resourceAvailability'
import { createHybridStudyLinksAccess } from '../studyLinksAccess'
import { localStudyLinksAccess } from '../studyLinksLocal'

const row = {
  kind: 'dictionary',
  key: 'Agneau',
  label_fr: 'Agneau',
  label_en: 'Lamb',
  detail_fr: null,
  detail_en: null,
  language: null,
  position: null,
  role: 'related',
}

const mockOpen = jest.mocked(openSQLiteDatabase)
const mockMarkCorrupt = jest.mocked(offlineResourceRegistry.markCorrupt)

const database = (getAllAsync: () => Promise<unknown>) => {
  const value = { getAllAsync: jest.fn(getAllAsync), closeAsync: jest.fn(async () => {}) }
  mockOpen.mockResolvedValue(value as never)
  return value
}

const subject = { kind: 'nave' as const, key: 'agneau' }

describe('localStudyLinksAccess', () => {
  beforeEach(() => jest.clearAllMocks())

  it('reads the links of a subject from the installed copy', async () => {
    const opened = database(async () => [row])

    const links = await localStudyLinksAccess.load(subject, 'fr')
    expect(links.map(link => link.key)).toEqual(['Agneau'])
    expect(opened.getAllAsync).toHaveBeenCalledWith(expect.any(String), [
      'nave',
      'agneau',
      'nave',
      'agneau',
    ])
    expect(opened.closeAsync).toHaveBeenCalled()
  })

  it('keeps a copy that is busy right now, and lets the API answer', async () => {
    database(async () => {
      throw new Error('database is locked')
    })
    const online = { load: jest.fn(async () => []) }
    const hybrid = createHybridStudyLinksAccess({
      offline: localStudyLinksAccess,
      online,
      isInstalled: async () => true,
    })

    await expect(hybrid.load(subject, 'fr')).resolves.toEqual([])
    expect(online.load).toHaveBeenCalledWith(subject, 'fr', undefined)
    expect(mockMarkCorrupt).not.toHaveBeenCalled()
  })

  it('keeps a copy whose tables this build does not know', async () => {
    database(async () => {
      throw new Error(
        "Call to function 'NativeStatement.finalizeAsync' has been rejected. → Caused by: no such table: study_link_nodes"
      )
    })

    await expect(localStudyLinksAccess.load(subject, 'fr')).rejects.toThrow('no such table')
    expect(mockMarkCorrupt).not.toHaveBeenCalled()
  })

  it('marks a copy SQLite cannot read corrupt', async () => {
    database(async () => {
      throw new Error(
        "Call to function 'NativeStatement.runAsync' has been rejected. → Caused by: database disk image is malformed"
      )
    })

    await expect(localStudyLinksAccess.load(subject, 'fr')).rejects.toThrow()
    expect(mockMarkCorrupt).toHaveBeenCalledWith({ kind: 'study-links' })
  })
})
