import {
  EncryptedArchiveError,
  extractEncryptedArchive,
  isEncryptedArchiveSupported,
} from '../../modules/bible-strong-archive'
import { appLogger } from './agentObservability'
import { toNativeFilePath } from './fileIntegrity'
import { MOBILE_RESOURCE_CATALOG } from './mobileResourceCatalog'
import { PLAIN_OFFLINE_ARCHIVES_REACHABLE } from './plainOfflineArchives'

/** Where an Offline copy is downloaded from and how its bytes are checked and extracted. */
export type OfflineArchiveSource =
  | { kind: 'plain'; url: string; archiveSha256: string }
  | {
      kind: 'encrypted'
      url: string
      /** SHA-256 of the downloaded encrypted file. */
      archiveSha256: string
      /** Installed revision and key derivation input: the plain archive SHA-256. */
      plainArchiveSha256: string
      resourceId: string
      keyVersion: number
    }

/**
 * Plain archive SHA-256s whose encrypted copy failed to extract on this device. Until the app
 * restarts, they install from the plain archive, so one bad encrypted copy (or one the device's
 * native extractor refuses) does not make an Offline copy impossible to install (issue #605).
 */
const encryptedCopiesRefused = new Set<string>()

/** For tests: forget the encrypted copies refused so far. */
export const resetRefusedEncryptedArchives = () => encryptedCopiesRefused.clear()

/**
 * Prefers the public encrypted copy when the catalog declares one and this binary holds its key
 * version (ADR-0065); otherwise keeps the App Check-protected plain archive.
 */
export const resolveOfflineArchiveSource = (
  url: string,
  plainArchiveSha256: string
): OfflineArchiveSource => {
  const entry = Object.values(MOBILE_RESOURCE_CATALOG.resources).find(
    resource => resource.archiveSha256 === plainArchiveSha256
  )
  const encrypted = entry?.encryptedArchive
  if (
    !entry ||
    !encrypted ||
    encryptedCopiesRefused.has(plainArchiveSha256) ||
    !isEncryptedArchiveSupported(encrypted.keyVersion)
  ) {
    return { kind: 'plain', url, archiveSha256: plainArchiveSha256 }
  }
  // Keep the plain URL's origin, so a development build pointed at a local Worker stays there.
  const encryptedUrl = new URL(encrypted.url)
  return {
    kind: 'encrypted',
    url: new URL(`${encryptedUrl.pathname}${encryptedUrl.search}`, new URL(url).origin).toString(),
    archiveSha256: encrypted.sha256,
    plainArchiveSha256,
    resourceId: entry.id,
    keyVersion: encrypted.keyVersion,
  }
}

export const unzipOfflineArchive = async (
  archivePath: string,
  extractionDirectory: string,
  source: OfflineArchiveSource
): Promise<void> => {
  if (source.kind === 'plain') {
    const { unzip } = await import('react-native-zip-archive')
    await unzip(toNativeFilePath(archivePath), toNativeFilePath(extractionDirectory), 'UTF-8')
    return
  }
  try {
    await extractEncryptedArchive({
      sourcePath: toNativeFilePath(archivePath),
      destinationPath: toNativeFilePath(extractionDirectory),
      resourceId: source.resourceId,
      archiveSha256: source.plainArchiveSha256,
      keyVersion: source.keyVersion,
    })
  } catch (error) {
    if (!(error instanceof EncryptedArchiveError)) throw error
    // The next attempt (the download queue retries on its own) fetches the plain archive.
    const fallsBackToPlain = PLAIN_OFFLINE_ARCHIVES_REACHABLE
    if (fallsBackToPlain) encryptedCopiesRefused.add(source.plainArchiveSha256)
    // Sentry keeps only the error code: the native message is what tells a wrong password from
    // a device failure.
    appLogger.captureError('download', 'resource_artifact.encrypted_extraction_failed', error, {
      errorCode: error.code,
      nativeMessage: error.cause instanceof Error ? error.cause.message : String(error.cause ?? ''),
      resourceId: source.resourceId,
      keyVersion: source.keyVersion,
      archiveSha256: source.archiveSha256,
      plainArchiveSha256: source.plainArchiveSha256,
      fallsBackToPlain,
    })
    throw error
  }
}
