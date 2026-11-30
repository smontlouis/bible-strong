/* eslint-disable import/first */

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///documents/',
  getInfoAsync: jest.fn(),
  deleteAsync: jest.fn(),
}))

jest.mock('~helpers/bibleVersions', () => ({
  versions: {
    LSG: { id: 'LSG' },
    DBY: { id: 'DBY' },
    DBR: { id: 'DBR' },
    BHG: { id: 'BHG' },
  },
}))

jest.mock('../biblesDb', () => ({
  isVersionInstalled: jest.fn(),
  removeBibleVersion: jest.fn(),
}))

jest.mock('../sqlite', () => ({
  dbManager: {
    getDB: jest.fn(),
  },
}))

jest.mock('../databases', () => ({
  getDictionaryDbPath: (work: string, language: string) =>
    `file:///documents/SQLite/${language}/dictionaries/${work}.sqlite`,
  getCommentaryDbPath: (resourceId: string, language: string) =>
    `file:///documents/SQLite/${language}/commentaries/${resourceId}.sqlite`,
  getDictionaryDirectoryDbPath: () => 'file:///documents/SQLite/shared/dictionary-directory.sqlite',
  getStudyLinksDbPath: () => 'file:///documents/SQLite/shared/study-links.sqlite',
  getBookIntroductionsDbPath: () => 'file:///documents/SQLite/shared/book-introductions.sqlite',
  getChapterIntroductionsDbPath: () =>
    'file:///documents/SQLite/shared/chapter-introductions.sqlite',
}))

jest.mock('~features/resources/resourceAvailability', () => ({
  offlineResourceRegistry: {
    getSnapshot: jest.fn(() => ({ resources: new Map() })),
    markMissing: jest.fn(),
  },
}))

jest.mock('~helpers/redWords', () => ({
  requireRedWordsPath: (versionId: string) => `file:///documents/red-words-${versionId}.json`,
  deleteRedWordsFile: jest.fn(),
}))

jest.mock('~helpers/pericopes', () => ({
  requirePericopePath: (versionId: string) =>
    `file:///documents/bible-${versionId.toLowerCase()}-pericope.json`,
  deletePericopeFile: jest.fn(),
}))

jest.mock('~helpers/loadPericope', () => ({
  clearPericopeCache: jest.fn(),
}))

jest.mock('~helpers/loadRedWords', () => ({
  clearRedWordsCache: jest.fn(),
}))

jest.mock('~helpers/strongBiblePublications', () => ({
  isStrongCapableBibleVersion: (versionId: string) =>
    versionId === 'LSG' || versionId === 'DBY' || versionId === 'DBR',
}))

jest.mock('../strongBibleSidecar', () => ({
  removeStrongBibleSidecar: jest.fn(),
}))

jest.mock('../interlinearBibleSidecar', () => ({
  removeInterlinearSidecar: jest.fn(),
}))

jest.mock('../strongLexiconModules', () => ({
  removeStrongLexiconModule: jest.fn(),
}))

jest.mock('../queryClient', () => ({
  queryClient: {
    invalidateQueries: jest.fn(),
  },
}))

jest.mock('../resourcePublication', () => ({
  resourcePublicationStore: {
    read: jest.fn(),
    remove: jest.fn(),
  },
}))

jest.mock('../downloadManager', () => ({
  downloadManager: { cancel: jest.fn() },
}))

import * as FileSystem from 'expo-file-system/legacy'
import { getDefaultStore } from 'jotai/vanilla'
import { downloadItemStatesAtom, type DownloadItemState } from '~state/downloadQueue'
import { downloadManager } from '../downloadManager'
import { isVersionInstalled, removeBibleVersion } from '../biblesDb'
import { createDownloadedItemDeletionPlan, deleteDownloadedItem } from '../deleteDownloadedItem'
import { dbManager } from '../sqlite'
import { removeStrongBibleSidecar } from '../strongBibleSidecar'
import { removeInterlinearSidecar } from '../interlinearBibleSidecar'
import { removeStrongLexiconModule } from '../strongLexiconModules'
import { queryClient } from '../queryClient'
import { deletePericopeFile } from '../pericopes'
import { deleteRedWordsFile } from '../redWords'
import { clearPericopeCache } from '../loadPericope'
import { clearRedWordsCache } from '../loadRedWords'
import { offlineResourceRegistry } from '~features/resources/resourceAvailability'

const mockGetInfoAsync = jest.mocked(FileSystem.getInfoAsync)
const mockDeleteAsync = jest.mocked(FileSystem.deleteAsync)
const mockIsVersionInstalled = jest.mocked(isVersionInstalled)
const mockRemoveBibleVersion = jest.mocked(removeBibleVersion)
const mockRemoveStrongBibleSidecar = jest.mocked(removeStrongBibleSidecar)
const mockRemoveInterlinearSidecar = jest.mocked(removeInterlinearSidecar)
const mockRemoveStrongLexiconModule = jest.mocked(removeStrongLexiconModule)
const mockGetDatabase = jest.mocked(dbManager.getDB)
const mockInvalidateQueries = jest.mocked(queryClient.invalidateQueries)
const mockDeletePericopeFile = jest.mocked(deletePericopeFile)
const mockDeleteRedWordsFile = jest.mocked(deleteRedWordsFile)
const mockGetResourceSnapshot = jest.mocked(offlineResourceRegistry.getSnapshot)

describe('deleteDownloadedItem', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockGetResourceSnapshot.mockReturnValue({ resources: new Map() } as never)
    mockIsVersionInstalled.mockResolvedValue(true)
    mockGetInfoAsync.mockResolvedValue({
      exists: false,
      uri: 'file:///missing',
      isDirectory: false,
    })
  })

  it('removes the version-specific Strong sidecar when uninstalling its Bible', async () => {
    await deleteDownloadedItem(createDownloadedItemDeletionPlan('bible:DBY'))

    expect(mockRemoveBibleVersion).toHaveBeenCalledWith('DBY')
    expect(mockRemoveStrongBibleSidecar).toHaveBeenCalledWith('DBY')
    expect(mockRemoveStrongBibleSidecar.mock.invocationCallOrder[0]).toBeLessThan(
      mockRemoveBibleVersion.mock.invocationCallOrder[0]!
    )
    expect(mockGetDatabase).not.toHaveBeenCalled()
  })

  it('removes the book and chapter introductions with the last Bible, and keeps them for another one', async () => {
    const introductions = 'file:///documents/SQLite/shared/book-introductions.sqlite'
    const chapterIntroductions = 'file:///documents/SQLite/shared/chapter-introductions.sqlite'
    await deleteDownloadedItem(createDownloadedItemDeletionPlan('bible:DBY'))
    expect(mockDeleteAsync).toHaveBeenCalledWith(introductions, { idempotent: true })
    expect(mockDeleteAsync).toHaveBeenCalledWith(chapterIntroductions, { idempotent: true })

    mockDeleteAsync.mockClear()
    mockGetResourceSnapshot.mockReturnValue({
      resources: new Map([
        [
          'bible:LSG',
          { resource: { kind: 'bible', versionId: 'LSG' }, availability: { status: 'available' } },
        ],
      ]),
    } as never)
    await deleteDownloadedItem(createDownloadedItemDeletionPlan('bible:DBY'))
    expect(mockDeleteAsync).not.toHaveBeenCalledWith(introductions, { idempotent: true })
    expect(mockDeleteAsync).not.toHaveBeenCalledWith(chapterIntroductions, { idempotent: true })
  })

  it('cancels a pending introductions download with the last Bible, and keeps it for another one', async () => {
    const store = getDefaultStore()
    const state = (id: string, status: DownloadItemState['status']) =>
      [id, { item: { id }, status, downloadProgress: 0, insertProgress: 0 }] as const
    store.set(
      downloadItemStatesAtom,
      new Map([
        state('book-introductions', 'queued'),
        state('chapter-introductions', 'downloading'),
        state('bible:LSG', 'completed'),
      ]) as never
    )
    try {
      await deleteDownloadedItem(createDownloadedItemDeletionPlan('bible:DBY'))
      expect(downloadManager.cancel).toHaveBeenCalledWith('book-introductions')
      expect(downloadManager.cancel).toHaveBeenCalledWith('chapter-introductions')
      expect(jest.mocked(downloadManager.cancel).mock.invocationCallOrder[1]).toBeLessThan(
        mockDeleteAsync.mock.invocationCallOrder.at(-1)!
      )

      jest.mocked(downloadManager.cancel).mockClear()
      mockGetResourceSnapshot.mockReturnValue({
        resources: new Map([
          [
            'bible:LSG',
            {
              resource: { kind: 'bible', versionId: 'LSG' },
              availability: { status: 'available' },
            },
          ],
        ]),
      } as never)
      await deleteDownloadedItem(createDownloadedItemDeletionPlan('bible:DBY'))
      expect(downloadManager.cancel).not.toHaveBeenCalled()
    } finally {
      store.set(downloadItemStatesAtom, new Map())
    }
  })

  it('leaves a finished introductions download as it is', async () => {
    const store = getDefaultStore()
    store.set(
      downloadItemStatesAtom,
      new Map([
        [
          'book-introductions',
          {
            item: { id: 'book-introductions' },
            status: 'completed',
            downloadProgress: 1,
            insertProgress: 1,
          },
        ],
      ]) as never
    )
    try {
      await deleteDownloadedItem(createDownloadedItemDeletionPlan('bible:DBY'))
      expect(downloadManager.cancel).not.toHaveBeenCalled()
    } finally {
      store.set(downloadItemStatesAtom, new Map())
    }
  })

  it('keeps the book introductions while a Bible is replaced by its new copy', async () => {
    await deleteDownloadedItem(
      createDownloadedItemDeletionPlan('bible:LSG', { bibleMode: 'replace' })
    )
    expect(mockDeleteAsync).not.toHaveBeenCalledWith(
      'file:///documents/SQLite/shared/book-introductions.sqlite',
      { idempotent: true }
    )
  })

  it('preserves the Strong sidecar when replacing the default Bible text', async () => {
    await deleteDownloadedItem(
      createDownloadedItemDeletionPlan('bible:LSG', { bibleMode: 'replace' })
    )

    expect(mockRemoveBibleVersion).toHaveBeenCalledWith('LSG')
    expect(mockRemoveStrongBibleSidecar).not.toHaveBeenCalled()
  })

  it.each(['remove', 'replace'] as const)(
    'removes bundled pericope and red-word data when the parent Bible is in %s mode',
    async bibleMode => {
      await deleteDownloadedItem(createDownloadedItemDeletionPlan('bible:LSG', { bibleMode }))

      expect(mockDeletePericopeFile).toHaveBeenCalledWith('LSG')
      expect(mockDeleteRedWordsFile).toHaveBeenCalledWith('LSG')
      expect(jest.mocked(clearPericopeCache)).toHaveBeenCalledWith('LSG')
      expect(jest.mocked(clearRedWordsCache)).toHaveBeenCalledWith('LSG')
    }
  )

  it.each(['bible-pericope:DBY', 'bible-red-words:DBY'])(
    'redirects legacy child deletion %s to the complete parent Bible bundle',
    async itemId => {
      const plan = createDownloadedItemDeletionPlan(itemId)

      expect(plan).toEqual(expect.objectContaining({ kind: 'bible', versionId: 'DBY' }))
      await deleteDownloadedItem(plan)

      expect(mockRemoveBibleVersion).toHaveBeenCalledWith('DBY')
      expect(mockDeletePericopeFile).toHaveBeenCalledWith('DBY')
      expect(mockDeleteRedWordsFile).toHaveBeenCalledWith('DBY')
    }
  )

  it('removes a sidecar without removing its Bible', async () => {
    await deleteDownloadedItem(createDownloadedItemDeletionPlan('bible-strong:DBY'))

    expect(mockRemoveStrongBibleSidecar).toHaveBeenCalledWith('DBY')
    expect(mockRemoveBibleVersion).not.toHaveBeenCalled()
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: ['bible'] })
    expect(mockInvalidateQueries).toHaveBeenCalledWith({
      queryKey: ['resource-publication', 'bible-strong:DBY'],
    })
  })

  it('removes both localized interlinear indexes before uninstalling BHG', async () => {
    await deleteDownloadedItem(createDownloadedItemDeletionPlan('bible:BHG'))

    expect(mockRemoveInterlinearSidecar).toHaveBeenCalledWith('fr')
    expect(mockRemoveInterlinearSidecar).toHaveBeenCalledWith('en')
    expect(mockRemoveBibleVersion).toHaveBeenCalledWith('BHG')
  })

  it('removes one localized interlinear index without removing BHG', async () => {
    await deleteDownloadedItem(createDownloadedItemDeletionPlan('bible-interlinear:BHG:en'))

    expect(mockRemoveInterlinearSidecar).toHaveBeenCalledWith('en')
    expect(mockRemoveBibleVersion).not.toHaveBeenCalled()
  })

  it('removes a modular Strong lexicon resource', async () => {
    await deleteDownloadedItem(createDownloadedItemDeletionPlan('strong-lexicon:resources'))

    expect(mockRemoveStrongLexiconModule).toHaveBeenCalledWith('resources')
  })

  it('removes the shared dictionary index with the last installed dictionary', async () => {
    mockGetResourceSnapshot.mockReturnValue({ resources: new Map() } as never)

    await deleteDownloadedItem(createDownloadedItemDeletionPlan('dictionary:bost:BOST:fr'))

    expect(FileSystem.deleteAsync).toHaveBeenCalledWith(
      'file:///documents/SQLite/fr/dictionaries/bost.sqlite',
      { idempotent: true }
    )
    expect(FileSystem.deleteAsync).toHaveBeenCalledWith(
      'file:///documents/SQLite/shared/dictionary-directory.sqlite',
      { idempotent: true }
    )
    expect(FileSystem.deleteAsync).toHaveBeenCalledWith(
      'file:///documents/SQLite/shared/study-links.sqlite',
      { idempotent: true }
    )
  })

  it('keeps the shared dictionary index while another dictionary remains installed', async () => {
    mockGetResourceSnapshot.mockReturnValue({
      resources: new Map([
        [
          'dictionary:westphal:WESTPHAL:fr',
          {
            resource: {
              kind: 'dictionary',
              work: 'westphal',
              resourceId: 'WESTPHAL',
              language: 'fr',
            },
            availability: { status: 'available' },
          },
        ],
      ]),
    } as never)

    await deleteDownloadedItem(createDownloadedItemDeletionPlan('dictionary:bost:BOST:fr'))

    expect(FileSystem.deleteAsync).not.toHaveBeenCalledWith(
      'file:///documents/SQLite/shared/dictionary-directory.sqlite',
      expect.anything()
    )
  })

  it('rejects an unknown download item instead of silently reporting success', async () => {
    await expect(
      deleteDownloadedItem(createDownloadedItemDeletionPlan('bible:UNKNOWN'))
    ).rejects.toThrow('UNKNOWN_DOWNLOADED_ITEM:bible:UNKNOWN')
  })
})
