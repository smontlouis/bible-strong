import * as FileSystem from 'expo-file-system/legacy'

import { downloadAndInsertBible } from '~helpers/downloadBibleToSqlite'
import { downloadResourceArtifact } from '~helpers/downloadResourceArtifact'
import { dbManager, openSQLiteDatabase } from '~helpers/sqlite'
import type { DatabaseId } from '~helpers/databaseTypes'
import {
  getCommentaryRequiredTables,
  resourceDatabaseRequiredTables,
} from '~helpers/resourceDatabaseSchema'
import type { DownloadItem } from '~state/downloadQueue'
import type {
  BibleDownloadItem,
  CommentaryDownloadItem,
  DatabaseDownloadItem,
  DictionaryDownloadItem,
  DictionaryDirectoryDownloadItem,
  StudyLinksDownloadItem,
  BookIntroductionsDownloadItem,
  ChapterIntroductionsDownloadItem,
  InterlinearIndexDownloadItem,
  StrongBibleIndexDownloadItem,
  StrongLexiconModuleDownloadItem,
} from './offlineCopy'
import { installStrongBibleSidecar } from './strongBibleSidecar'
import type { StrongBibleVersionId } from './strongBiblePublications'
import { installInterlinearSidecar } from './interlinearBibleSidecar'
import type { DownloadResourceArtifactResult } from './downloadResourceArtifact'
import { installAtomicResourceFile } from './atomicResourceFile'
import { installStrongLexiconModule } from './strongLexiconModules'
import type { ResourceInstallationLifecycle } from './resourceInstallationLifecycle'
import { verifyFileSha256 } from './fileIntegrity'
import { unzipOfflineArchive } from './offlineArchiveSource'

export interface ResourceInstallationCallbacks {
  onDownloadProgress: (progress: number) => void
  onInsertProgress: (progress: number) => void
  onStatusInserting: () => void
  onResumable: (resumable: FileSystem.DownloadResumable | null) => void
  isCancelled: () => boolean
  installationLifecycle: ResourceInstallationLifecycle
}

const downloadFile = async (
  item:
    | DatabaseDownloadItem
    | DictionaryDownloadItem
    | DictionaryDirectoryDownloadItem
    | StudyLinksDownloadItem
    | BookIntroductionsDownloadItem
    | ChapterIntroductionsDownloadItem
    | CommentaryDownloadItem,
  callbacks: ResourceInstallationCallbacks,
  destinationPath = item.destinationPath!
) => {
  const result = await downloadResourceArtifact({
    url: item.url,
    archiveSha256: item.expectedArchiveSha256,
    destinationPath,
    onDownloadProgress: ({ totalBytesWritten }) => {
      callbacks.onDownloadProgress(Math.min(totalBytesWritten / item.estimatedSize, 1))
    },
    onResumable: callbacks.onResumable,
    isCancelled: callbacks.isCancelled,
  })

  if (callbacks.isCancelled()) throw new Error('CANCELLED')
  return result
}

const installBible = async (item: BibleDownloadItem, callbacks: ResourceInstallationCallbacks) => {
  const versionId = item.versionId

  const result = await downloadAndInsertBible(versionId, item.url, {
    onDownloadProgress: ({ totalBytesWritten }) => {
      callbacks.onDownloadProgress(Math.min(totalBytesWritten / item.estimatedSize, 1))
    },
    onResumable: callbacks.onResumable,
    onInsertProgress: progress => {
      callbacks.onStatusInserting()
      callbacks.onInsertProgress(progress)
    },
    isCancelled: callbacks.isCancelled,
    canonicalArtifact: item.canonicalArtifact,
    declaredTextIdentity: item.declaredTextIdentity,
    archiveEntry: item.archiveEntry,
    archiveEntries: item.archiveEntries,
    expectedArchiveSha256: item.expectedArchiveSha256,
    installationLifecycle: callbacks.installationLifecycle,
  })

  callbacks.onResumable(null)
  return result
}

const installDatabase = async (
  item:
    | DatabaseDownloadItem
    | DictionaryDownloadItem
    | DictionaryDirectoryDownloadItem
    | StudyLinksDownloadItem
    | BookIntroductionsDownloadItem
    | ChapterIntroductionsDownloadItem
    | CommentaryDownloadItem,
  callbacks: ResourceInstallationCallbacks
) => {
  const dbId =
    item.type === 'database'
      ? item.databaseId
      : item.type === 'dictionary-directory'
        ? 'DICTIONARY_DIRECTORY'
        : item.type === 'study-links'
          ? 'STUDY_LINKS'
          : item.type === 'book-introductions'
            ? 'BOOK_INTRODUCTIONS'
            : item.type === 'chapter-introductions'
              ? 'CHAPTER_INTRODUCTIONS'
              : item.resourceId
  const lang = 'lang' in item ? item.lang : 'shared'
  const destinationPath = item.destinationPath
  const destinationFileName = destinationPath.split('/').pop()!
  const destinationDirectory = destinationPath.slice(0, -(destinationFileName.length + 1))
  const archivePath = `${destinationPath}.download.zip`
  const extractionDirectory = `${destinationPath}.extract/`
  await FileSystem.deleteAsync(archivePath, { idempotent: true })
  await FileSystem.deleteAsync(extractionDirectory, { idempotent: true })
  try {
    await FileSystem.makeDirectoryAsync(destinationDirectory, { intermediates: true })
    const result = await downloadFile(item, callbacks, archivePath)
    if (item.expectedArchiveSha256) {
      await verifyFileSha256(
        archivePath,
        result.archive.archiveSha256,
        `RESOURCE_DATABASE_ARCHIVE_CHECKSUM_MISMATCH:${dbId}:${lang}`
      )
    }
    await callbacks.installationLifecycle.prepare(result)

    await FileSystem.makeDirectoryAsync(extractionDirectory, { intermediates: true })
    await unzipOfflineArchive(archivePath, extractionDirectory, result.archive)
    const temporaryPath = `${extractionDirectory}${item.archiveEntry}`
    const extractedInfo = await FileSystem.getInfoAsync(temporaryPath)
    if (!extractedInfo.exists || extractedInfo.isDirectory) {
      throw new Error(`RESOURCE_DATABASE_ARCHIVE_ENTRY_MISSING:${dbId}:${lang}`)
    }
    if (item.type === 'database' && dbId === 'TIMELINE') {
      const timeline = JSON.parse(await FileSystem.readAsStringAsync(temporaryPath)) as unknown
      if (
        !Array.isArray(timeline) ||
        timeline.some(
          event =>
            typeof event !== 'object' ||
            event === null ||
            !('slug' in event) ||
            typeof event.slug !== 'string'
        )
      ) {
        throw new Error(`RESOURCE_DATABASE_SCHEMA_MISMATCH:${dbId}:${lang}`)
      }
    } else {
      const fileName = temporaryPath.split('/').pop()!
      const directory = temporaryPath.slice(0, -(fileName.length + 1))
      const candidate = await openSQLiteDatabase(fileName, { useNewConnection: true }, directory)
      try {
        const integrity = await candidate.getFirstAsync<{ integrity_check: string }>(
          'PRAGMA integrity_check'
        )
        if (integrity?.integrity_check !== 'ok') {
          throw new Error(`RESOURCE_DATABASE_INTEGRITY_FAILED:${dbId}:${lang}`)
        }
        const tables = await candidate.getAllAsync<{ name: string }>(
          `SELECT name FROM sqlite_schema WHERE type='table'`
        )
        const tableNames = new Set(tables.map(table => table.name.toLowerCase()))
        if (
          (item.type === 'study-links'
            ? ['study_link_nodes', 'study_links']
            : item.type === 'book-introductions'
              ? ['book_introductions']
              : item.type === 'chapter-introductions'
                ? ['chapter_introductions']
                : item.type === 'dictionary-directory'
                  ? [
                      'dictionary_works',
                      'dictionary_entries',
                      'dictionary_correspondences',
                      'dictionary_correspondence_members',
                      'dictionary_passage_anchors',
                    ]
                  : item.type === 'dictionary'
                    ? ['dictionnaire']
                    : item.type === 'commentary'
                      ? getCommentaryRequiredTables(tableNames)
                      : resourceDatabaseRequiredTables[dbId as DatabaseId]
          )?.some(table => !tableNames.has(table.toLowerCase()))
        ) {
          throw new Error(`RESOURCE_DATABASE_SCHEMA_MISMATCH:${dbId}:${lang}`)
        }
      } finally {
        await candidate.closeAsync()
      }
    }

    const database =
      item.type === 'database'
        ? dbManager.getDB(item.databaseId as DatabaseId, item.lang)
        : undefined
    await installAtomicResourceFile({
      candidatePath: temporaryPath,
      destinationPath,
      beforeSwap: () => database?.close(),
      afterSwap: async () => {
        if (item.type === 'database' && dbId !== 'TIMELINE') await database?.init()
        await callbacks.installationLifecycle.commit(result)
      },
      beforeRollback: () => database?.close(),
      afterRollback: restored =>
        restored && item.type === 'database' && dbId !== 'TIMELINE' ? database?.init() : undefined,
    })
    return result
  } finally {
    await FileSystem.deleteAsync(archivePath, { idempotent: true })
    await FileSystem.deleteAsync(extractionDirectory, { idempotent: true })
  }
}

const installBibleStrongSidecar = async (
  item: StrongBibleIndexDownloadItem,
  callbacks: ResourceInstallationCallbacks
) => {
  return installStrongBibleSidecar(item.versionId as StrongBibleVersionId, item.strongArtifact, {
    onDownloadProgress: ({ totalBytesWritten }) => {
      callbacks.onDownloadProgress(Math.min(totalBytesWritten / item.estimatedSize, 1))
    },
    onResumable: callbacks.onResumable,
    onStatusInserting: callbacks.onStatusInserting,
    onInsertProgress: callbacks.onInsertProgress,
    isCancelled: callbacks.isCancelled,
    installationLifecycle: callbacks.installationLifecycle,
  })
}

const installBibleInterlinearSidecar = async (
  item: InterlinearIndexDownloadItem,
  callbacks: ResourceInstallationCallbacks
) => {
  if (item.interlinearDatasetId !== 'STEP' || item.url !== item.interlinearArtifact.url) {
    throw new Error(`INVALID_INTERLINEAR_DOWNLOAD_ITEM:${item.id}`)
  }
  return installInterlinearSidecar(item.lang, item.interlinearArtifact, item.interlinearDatasetId, {
    onDownloadProgress: ({ totalBytesWritten }) => {
      callbacks.onDownloadProgress(Math.min(totalBytesWritten / item.estimatedSize, 1))
    },
    onResumable: callbacks.onResumable,
    onStatusInserting: callbacks.onStatusInserting,
    onInsertProgress: callbacks.onInsertProgress,
    isCancelled: callbacks.isCancelled,
    installationLifecycle: callbacks.installationLifecycle,
  })
}

const installLexiconModule = async (
  item: StrongLexiconModuleDownloadItem,
  callbacks: ResourceInstallationCallbacks
) => {
  if (item.url !== item.strongLexiconArtifact.url) {
    throw new Error(`INVALID_STRONG_LEXICON_DOWNLOAD_ITEM:${item.id}`)
  }
  return installStrongLexiconModule(item.strongLexiconModuleId, item.strongLexiconArtifact, {
    onDownloadProgress: ({ totalBytesWritten }) => {
      callbacks.onDownloadProgress(Math.min(totalBytesWritten / item.estimatedSize, 1))
    },
    onResumable: callbacks.onResumable,
    onStatusInserting: callbacks.onStatusInserting,
    onInsertProgress: callbacks.onInsertProgress,
    isCancelled: callbacks.isCancelled,
    installationLifecycle: callbacks.installationLifecycle,
  })
}

export const installResourceDatabaseItem = async (
  item: DownloadItem,
  callbacks: ResourceInstallationCallbacks
): Promise<DownloadResourceArtifactResult> => {
  switch (item.type) {
    case 'bible':
      return installBible(item, callbacks)
    case 'bible-strong-sidecar':
      return installBibleStrongSidecar(item, callbacks)
    case 'bible-interlinear-sidecar':
      return installBibleInterlinearSidecar(item, callbacks)
    case 'strong-lexicon-module':
      return installLexiconModule(item, callbacks)
    case 'database':
      return installDatabase(item, callbacks)
    case 'dictionary':
      return installDatabase(item, callbacks)
    case 'dictionary-directory':
      return installDatabase(item, callbacks)
    case 'study-links':
      return installDatabase(item, callbacks)
    case 'book-introductions':
      return installDatabase(item, callbacks)
    case 'chapter-introductions':
      return installDatabase(item, callbacks)
    case 'commentary':
      return installDatabase(item, callbacks)
  }
}
