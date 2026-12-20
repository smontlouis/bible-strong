import * as FileSystem from 'expo-file-system/legacy'

import {
  getBibleVersionMetadata,
  getInstalledVersions,
  removeBibleVersion,
} from '~helpers/biblesDb'
import { getAppResourceLanguage } from '~i18n'
import {
  createInterlinearSidecarDownloadPlan,
  createOfflineCopyDownloadItem,
  createStrongSidecarDownloadPlan,
} from '~helpers/downloadItemFactory'
import { installManagedResource } from '~helpers/managedResourceInstallation'
import { loadMobileResourceCatalog } from '~helpers/mobileResourceCatalog'
import { getDownloadItemIdentity, type DownloadItem } from '~helpers/offlineCopy'
import type { OfflineCopyIdentity } from '~helpers/offlineCopyId'
import { isCanonicalBibleSchemaVersion } from '~helpers/canonicalBibleInstallation'
import { getInterlinearSidecarAvailability } from '~helpers/interlinearBibleSidecar'
import { storage } from '~helpers/storage'
import { getStrongBibleSidecarAvailability } from '~helpers/strongBibleSidecar'
import { createStrongLexiconModuleDownloadItem } from '~helpers/strongLexiconDownloadItems'
import { getStrongLexiconModuleAvailability } from '~helpers/strongLexiconModules'

import {
  createLegacyResourceMigration,
  type LegacyReplacementResource,
} from './legacyResourceMigration'
import {
  inspectLegacyResourceEvidence,
  resetLegacyReferenceEvidenceCaptureState,
} from './legacyResourceEvidence'
import { migrateLegacyPersistedReferences } from './legacyPersistedReferences'
import { createLegacyResourceCleanup } from './legacyResourceCleanup'

/** An installation is already a large download: give the live catalog longer than startup does. */
const INSTALLATION_CATALOG_TIMEOUT_MS = 15_000

const loadReplacementCatalog = async (stage: 'plan' | 'install'): Promise<void> => {
  await loadMobileResourceCatalog(
    fetch,
    stage === 'install'
      ? { retryFallback: true, timeoutMs: INSTALLATION_CATALOG_TIMEOUT_MS }
      : undefined
  )
}

const toReplacementResource = (item: DownloadItem): LegacyReplacementResource => ({
  identity: getDownloadItemIdentity(item),
  estimatedSize: item.estimatedSize,
  label: item.name,
})

const resolveReplacementPlan = async (
  request: OfflineCopyIdentity
): Promise<LegacyReplacementResource[]> => {
  switch (request.kind) {
    case 'strong-bible-index': {
      const [availability, isCanonicalReady] = await Promise.all([
        getStrongBibleSidecarAvailability(request.versionId),
        isCanonicalBibleReady(request.versionId),
      ])
      if (availability.status === 'available' && isCanonicalReady) return []
      return createStrongSidecarDownloadPlan(
        request.versionId,
        isCanonicalReady ? availability.status : 'base-incompatible'
      ).map(toReplacementResource)
    }
    case 'interlinear-index': {
      const [availability, isCanonicalReady] = await Promise.all([
        getInterlinearSidecarAvailability(request.language),
        isCanonicalBibleReady('BHG'),
      ])
      if (availability.status === 'available' && isCanonicalReady) return []
      return createInterlinearSidecarDownloadPlan(
        request.language,
        isCanonicalReady ? availability.status : 'base-incompatible'
      ).map(toReplacementResource)
    }
    case 'strong-lexicon-module': {
      const availability = await getStrongLexiconModuleAvailability(request.moduleId)
      return availability.status === 'available'
        ? []
        : [toReplacementResource(createStrongLexiconModuleDownloadItem(request.moduleId))]
    }
    default:
      throw new Error(`LEGACY_REPLACEMENT_REQUEST_UNSUPPORTED:${request.kind}`)
  }
}

/**
 * A replacement Bible is ready once the installed copy names its text: an index is then matched
 * against that text itself. Which revision is published is no concern of the migration, so a
 * republished Bible never fails it (ADR-0079).
 */
const isCanonicalBibleReady = async (versionId: string): Promise<boolean> => {
  const metadata = await getBibleVersionMetadata(versionId)
  if (!metadata?.textRevision || !metadata.textSha256) return false
  if (versionId === 'BHG') return true
  if (versionId === 'LSG' || versionId === 'KJV') {
    return isCanonicalBibleSchemaVersion(metadata.schemaVersion)
  }
  return false
}

const isReplacementReady = async (identity: OfflineCopyIdentity): Promise<boolean> => {
  switch (identity.kind) {
    case 'bible':
      return isCanonicalBibleReady(identity.versionId)
    case 'strong-bible-index':
      return (await getStrongBibleSidecarAvailability(identity.versionId)).status === 'available'
    case 'interlinear-index':
      return (await getInterlinearSidecarAvailability(identity.language)).status === 'available'
    case 'strong-lexicon-module':
      return (await getStrongLexiconModuleAvailability(identity.moduleId)).status === 'available'
    default:
      return false
  }
}

const installReplacement = async (
  identity: OfflineCopyIdentity,
  reportProgress: (update: { progress: number; message?: string }) => void
): Promise<void> => {
  const item = createOfflineCopyDownloadItem(identity)
  await installManagedResource(item, {
    onDownloadProgress: progress =>
      reportProgress({ progress: progress * 0.8, message: 'migration.download' }),
    onInsertProgress: progress =>
      reportProgress({ progress: 0.8 + progress * 0.2, message: 'migration.install' }),
    onStatusInserting: () => reportProgress({ progress: 0.8, message: 'migration.install' }),
    onResumable: () => {},
    isCancelled: () => false,
  })
}

const { cleanupLegacyIdentity, finalizeCleanup } = createLegacyResourceCleanup({
  documentDirectory: FileSystem.documentDirectory ?? '',
  deleteFile: path => FileSystem.deleteAsync(path, { idempotent: true }),
  getInstalledBibleVersions: getInstalledVersions,
  removeInstalledBibleVersion: removeBibleVersion,
  storage,
  resetReferenceEvidenceCapture: resetLegacyReferenceEvidenceCaptureState,
})

export const legacyResourceMigration = createLegacyResourceMigration({
  inspectEvidence: () =>
    inspectLegacyResourceEvidence({
      documentDirectory: FileSystem.documentDirectory ?? '',
      rootLanguage: getAppResourceLanguage(),
      storage,
      getInstalledBibleVersions: getInstalledVersions,
      getFileInfo: async path => {
        const info = await FileSystem.getInfoAsync(path)
        return { exists: info.exists, ...(info.exists ? { size: info.size } : {}) }
      },
    }),
  loadReplacementCatalog,
  resolveReplacementPlan,
  isReplacementReady,
  installReplacement,
  migratePersistedReferences: async () => migrateLegacyPersistedReferences(storage),
  cleanupLegacyIdentity,
  finalizeCleanup,
})
