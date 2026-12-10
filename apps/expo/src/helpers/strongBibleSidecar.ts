import * as FileSystem from 'expo-file-system/legacy'

import { getBibleVersionMetadata } from './biblesDb'
import { getSharedSqliteDirPath } from './databaseTypes'
import { downloadResourceArtifact } from './downloadResourceArtifact'
import { verifyFileSha256 } from './fileIntegrity'
import { unzipOfflineArchive } from './offlineArchiveSource'
import { AsyncConnectionRegistry } from './asyncConnectionRegistry'
import { openSQLiteDatabase, type SQLiteDatabase } from './sqlite'
import {
  classifyStrongBibleSidecarMetadata,
  validateStrongBibleSidecarSnapshot,
  type ExpectedStrongBibleSidecar,
  type StrongBibleSidecarCounts,
  type StrongBibleSidecarMetadata,
  type StrongBibleSidecarSnapshot,
} from './strongBibleSidecarValidation'
import {
  getStrongDatasetId,
  isStrongCapableBibleVersion,
  REVERSE_INTERLINEAR_MIN_SCHEMA_VERSION,
  STRONG_BIBLE_INDEX_MIN_SCHEMA_VERSION,
  type StrongBiblePublication,
  type StrongBibleVersionId,
} from './strongBiblePublications'
import type { StrongBibleIdentityKind, StrongBibleSpan } from './canonicalStrongVerse'
import { STRONG_IDENTITY_KINDS } from './strongIdentities'
import { installAtomicResourceFile, restoreOrphanedResourceBackup } from './atomicResourceFile'
import {
  getStrongBibleConcordanceCandidates,
  pickStrongBibleConcordanceIdentities,
} from './strongBibleConcordance'
import type { ResourceInstallationLifecycle } from './resourceInstallationLifecycle'
import {
  decodeStrongBibleOccurrenceCursor,
  encodeStrongBibleOccurrenceCursor,
} from '~features/resources/strongBibleContract'

class StrongBibleSidecarMissingError extends Error {}

const strongBibleConnections = new AsyncConnectionRegistry<StrongBibleVersionId, SQLiteDatabase>(
  async versionId => {
    const path = getStrongBibleSidecarPath(versionId)
    await restoreOrphanedResourceBackup(path, `${path}.backup`)
    const file = await FileSystem.getInfoAsync(path)
    if (!file.exists || file.size === 0) throw new StrongBibleSidecarMissingError()

    const directory = getStrongBibleSidecarDirectory()
    await FileSystem.makeDirectoryAsync(directory, { intermediates: true })
    return openSQLiteDatabase(
      getStrongBibleSidecarFileName(versionId),
      { useNewConnection: true },
      directory
    )
  },
  database => database.closeAsync()
)
const validatedSidecars = new Map<StrongBibleVersionId, StrongBibleSidecarMetadata>()
const IDENTITY_KINDS = STRONG_IDENTITY_KINDS

export type StrongBibleSidecarAvailability =
  | { status: 'unsupported' }
  | { status: 'base-missing' }
  | {
      status: 'base-incompatible'
      baseTextRevision?: string
      requiredTextRevision: string
    }
  | { status: 'missing' }
  | {
      status: 'incompatible'
      baseTextRevision?: string
      sidecarTextRevision?: string
    }
  | { status: 'corrupt'; reason: string }
  | {
      status: 'available'
      versionId: StrongBibleVersionId
      datasetId: string
      textRevision: string
      textSha256?: string
      strongRevision: string
    }

export interface StrongBibleSidecarInstallCallbacks {
  onDownloadProgress?: FileSystem.DownloadProgressCallback
  onResumable?: (resumable: FileSystem.DownloadResumable | null) => void
  onStatusInserting?: () => void
  onInsertProgress?: (progress: number) => void
  isCancelled?: () => boolean
  installationLifecycle?: ResourceInstallationLifecycle
}

export const getStrongBibleSidecarDirectory = (): string =>
  `${getSharedSqliteDirPath()}/strong-bibles`

export const getStrongBibleSidecarPath = (versionId: StrongBibleVersionId): string =>
  `${getStrongBibleSidecarDirectory()}/${getStrongBibleSidecarFileName(versionId)}`

const getStrongBibleSidecarFileName = (versionId: StrongBibleVersionId): string =>
  `bible-${versionId.toLowerCase()}-strong.sqlite`

export const getStrongBibleSidecarAvailability = async (
  versionId: string
): Promise<StrongBibleSidecarAvailability> => {
  if (!isStrongCapableBibleVersion(versionId)) return { status: 'unsupported' }
  const baseMetadata = await getBibleVersionMetadata(versionId)
  if (!baseMetadata) return { status: 'base-missing' }

  try {
    return await withStrongBibleSidecar(versionId, async database => {
      let metadata = validatedSidecars.get(versionId)
      if (!metadata) {
        metadata = await readMetadata(database)
        const snapshot = await readStrongBibleSidecarSnapshot(database)
        const expected = getExpectedSidecar(versionId, snapshot)
        const compatibility = classifyStrongBibleSidecarMetadata(metadata, expected, {
          textRevision: baseMetadata.textRevision ?? '',
          textSha256: baseMetadata.textSha256 ?? '',
        })
        if (compatibility === 'incompatible') {
          return {
            status: 'incompatible',
            baseTextRevision: baseMetadata.textRevision,
            sidecarTextRevision: metadata.textRevision,
          }
        }
        validateStrongBibleSidecarSnapshot(snapshot, expected)
        metadata = snapshot.metadata
        validatedSidecars.set(versionId, metadata)
      }
      if (
        baseMetadata.textRevision !== metadata.textRevision ||
        baseMetadata.textSha256 !== metadata.textSha256
      ) {
        return {
          status: 'incompatible',
          baseTextRevision: baseMetadata.textRevision,
          sidecarTextRevision: metadata.textRevision,
        }
      }
      return {
        status: 'available',
        versionId,
        datasetId: metadata.datasetId,
        textRevision: metadata.textRevision,
        textSha256: metadata.textSha256,
        strongRevision: metadata.strongRevision,
      }
    })
  } catch (error) {
    if (error instanceof StrongBibleSidecarMissingError) return { status: 'missing' }
    return {
      status: 'corrupt',
      reason: error instanceof Error ? error.message : String(error),
    }
  }
}

export const installStrongBibleSidecar = async (
  versionId: StrongBibleVersionId,
  artifact: StrongBiblePublication['strong'],
  callbacks: StrongBibleSidecarInstallCallbacks = {}
) => {
  const baseMetadata = await getBibleVersionMetadata(versionId)
  if (!baseMetadata) throw new Error(`STRONG_BIBLE_BASE_MISSING:${versionId}`)
  const archivePath = `${FileSystem.cacheDirectory}bible-${versionId}-strong-temp.zip`
  const extractionDirectory = `${FileSystem.cacheDirectory}bible-${versionId}-strong-extract/`
  const extractedPath = `${extractionDirectory}${artifact.entry}`
  try {
    const downloadResult = await downloadResourceArtifact({
      url: artifact.url,
      archiveSha256: artifact.archiveSha256,
      destinationPath: archivePath,
      downloadOptions: { cache: false },
      onDownloadProgress: callbacks.onDownloadProgress,
      onResumable: callbacks.onResumable,
      isCancelled: callbacks.isCancelled,
    })
    if (callbacks.isCancelled?.()) throw new Error('CANCELLED')
    await verifyFileSha256(
      archivePath,
      downloadResult.archive.archiveSha256,
      `STRONG_BIBLE_ARCHIVE_CHECKSUM_MISMATCH:${versionId}`
    )
    await callbacks.installationLifecycle?.prepare(downloadResult)

    callbacks.onStatusInserting?.()
    callbacks.onInsertProgress?.(0)
    await FileSystem.deleteAsync(extractionDirectory, { idempotent: true })
    await FileSystem.makeDirectoryAsync(extractionDirectory, { intermediates: true })
    callbacks.onInsertProgress?.(0.1)
    await unzipOfflineArchive(archivePath, extractionDirectory, downloadResult.archive)
    callbacks.onInsertProgress?.(0.55)
    callbacks.onInsertProgress?.(0.7)
    await verifyExtractedStrongBibleSidecar(versionId, extractionDirectory, artifact.entry, {
      textRevision: baseMetadata.textRevision ?? '',
      textSha256: baseMetadata.textSha256 ?? '',
    })
    callbacks.onInsertProgress?.(0.9)
    await activateStrongBibleSidecar(versionId, extractedPath, () =>
      callbacks.installationLifecycle?.commit(downloadResult)
    )
    callbacks.onInsertProgress?.(1)
    return downloadResult
  } finally {
    callbacks.onResumable?.(null)
    await FileSystem.deleteAsync(archivePath, { idempotent: true })
    await FileSystem.deleteAsync(extractionDirectory, { idempotent: true })
  }
}

export const removeStrongBibleSidecar = async (versionId: StrongBibleVersionId): Promise<void> => {
  await strongBibleConnections.withExclusiveAccess(versionId, async () => {
    validatedSidecars.delete(versionId)
    await FileSystem.deleteAsync(getStrongBibleSidecarPath(versionId), { idempotent: true })
  })
}

type StrongBibleSpanRow = {
  verse: number
  ordinal: number
  startOffset: number
  length: number
  identityOrder: number | null
  kind: number | null
  code: string | null
  primaryStepTokenId: number | null
  sourceOrder: number | null
  extraStepTokenId: number | null
}

const groupStrongBibleSpanRows = <Row extends StrongBibleSpanRow, GroupKey extends string | number>(
  rows: Row[],
  getGroupKey: (row: Row) => GroupKey
): Map<GroupKey, StrongBibleSpan[]> => {
  const spansByGroup = new Map<GroupKey, StrongBibleSpan[]>()
  const spanKeys = new Map<string, StrongBibleSpan>()
  for (const row of rows) {
    const groupKey = getGroupKey(row)
    const key = `${groupKey}:${row.ordinal}`
    let span = spanKeys.get(key)
    if (!span) {
      span = {
        ordinal: row.ordinal,
        startOffset: row.startOffset,
        length: row.length,
        stepTokenIds: row.primaryStepTokenId == null ? [] : [row.primaryStepTokenId],
        identities: [],
      }
      spanKeys.set(key, span)
      const groupSpans = spansByGroup.get(groupKey) ?? []
      groupSpans.push(span)
      spansByGroup.set(groupKey, groupSpans)
    }
    if (row.extraStepTokenId != null && !span.stepTokenIds?.includes(row.extraStepTokenId)) {
      span.stepTokenIds?.push(row.extraStepTokenId)
    }
    const kind = row.kind == null ? undefined : IDENTITY_KINDS[row.kind]
    if (
      kind &&
      row.code &&
      !span.identities.some(identity => identity.kind === kind && identity.code === row.code)
    ) {
      span.identities.push({
        kind: kind as StrongBibleIdentityKind,
        code: row.code,
      })
    }
  }
  return spansByGroup
}

export const loadStrongBibleChapterSpans = async (
  versionId: StrongBibleVersionId,
  book: number,
  chapter: number
): Promise<Record<number, StrongBibleSpan[]>> => {
  const availability = await getStrongBibleSidecarAvailability(versionId)
  if (availability.status !== 'available') {
    throw new Error(`STRONG_BIBLE_SIDECAR_${availability.status.toUpperCase()}:${versionId}`)
  }
  const rows = await withStrongBibleSidecar(versionId, database =>
    database.getAllAsync<StrongBibleSpanRow>(
      `SELECT v.verse, o.ordinal, o.startOffset, o.length,
            w.identityOrder, c.kind, c.code,
            o.stepTokenId AS primaryStepTokenId,
            e.sourceOrder, e.stepTokenId AS extraStepTokenId
     FROM Verses v
     JOIN WordSpans o ON o.verseId=v.id
     LEFT JOIN WordStrongCodes w
       ON w.verseId=o.verseId AND w.ordinal=o.ordinal
     LEFT JOIN StrongCodes c ON c.id=w.codeId
     LEFT JOIN WordStepTokenExtras e
       ON e.verseId=o.verseId AND e.targetOrdinal=o.ordinal
     WHERE v.bookOrder=? AND v.chapter=? AND (o.isAligned=1 OR o.length=0)
     ORDER BY v.verse, o.ordinal, w.identityOrder, e.sourceOrder`,
      [book, chapter]
    )
  )
  return Object.fromEntries(groupStrongBibleSpanRows(rows, row => row.verse)) as Record<
    number,
    StrongBibleSpan[]
  >
}

export const loadReverseInterlinearChapterSpans = async (
  versionId: StrongBibleVersionId,
  book: number,
  chapter: number
): Promise<Record<number, StrongBibleSpan[]>> => {
  const availability = await getStrongBibleSidecarAvailability(versionId)
  if (availability.status !== 'available') {
    throw new Error(`STRONG_BIBLE_SIDECAR_${availability.status.toUpperCase()}:${versionId}`)
  }
  const rows = await withStrongBibleSidecar(versionId, database =>
    database.getAllAsync<{
      verse: number
      ordinal: number
      startOffset: number
      length: number
      identityOrder: number | null
      kind: number | null
      code: string | null
      primaryStepTokenId: number | null
      sourceOrder: number | null
      extraStepTokenId: number | null
    }>(
      `SELECT v.verse, o.ordinal, o.startOffset, o.length,
            w.identityOrder, c.kind, c.code,
            o.stepTokenId AS primaryStepTokenId,
            e.sourceOrder, e.stepTokenId AS extraStepTokenId
       FROM Verses v
       JOIN WordSpans o ON o.verseId=v.id
       LEFT JOIN WordStrongCodes w
         ON w.verseId=o.verseId AND w.ordinal=o.ordinal
       LEFT JOIN StrongCodes c ON c.id=w.codeId
       LEFT JOIN WordStepTokenExtras e
         ON e.verseId=o.verseId AND e.targetOrdinal=o.ordinal
      WHERE v.bookOrder=? AND v.chapter=? AND (o.isAligned=1 OR o.length=0)
      ORDER BY v.verse, o.ordinal, w.identityOrder, e.sourceOrder`,
      [book, chapter]
    )
  )
  const spansByVerse: Record<number, StrongBibleSpan[]> = {}
  const spanKeys = new Map<string, StrongBibleSpan>()
  for (const row of rows) {
    const key = `${row.verse}:${row.ordinal}`
    let span = spanKeys.get(key)
    if (!span) {
      span = {
        ordinal: row.ordinal,
        startOffset: row.startOffset,
        length: row.length,
        stepTokenIds: row.primaryStepTokenId == null ? [] : [row.primaryStepTokenId],
        identities: [],
      }
      spanKeys.set(key, span)
      spansByVerse[row.verse] ??= []
      spansByVerse[row.verse].push(span)
    }
    if (row.extraStepTokenId != null && !span.stepTokenIds?.includes(row.extraStepTokenId)) {
      span.stepTokenIds?.push(row.extraStepTokenId)
    }
    const kind = row.kind == null ? undefined : IDENTITY_KINDS[row.kind]
    if (
      kind &&
      row.code &&
      !span.identities.some(identity => identity.kind === kind && identity.code === row.code)
    ) {
      span.identities.push({
        kind: kind as StrongBibleIdentityKind,
        code: row.code,
      })
    }
  }
  return spansByVerse
}

export const loadStrongBibleVerseSpans = async (
  versionId: StrongBibleVersionId,
  book: number,
  chapter: number,
  verse: number
): Promise<StrongBibleSpan[]> => {
  await assertStrongBibleSidecarAvailable(versionId)
  const rows = await withStrongBibleSidecar(versionId, database =>
    database.getAllAsync<StrongBibleSpanRow>(
      `SELECT v.verse, o.ordinal, o.startOffset, o.length,
            w.identityOrder, c.kind, c.code,
            o.stepTokenId AS primaryStepTokenId,
            e.sourceOrder, e.stepTokenId AS extraStepTokenId
       FROM Verses v
       JOIN WordSpans o ON o.verseId=v.id
       LEFT JOIN WordStrongCodes w
         ON w.verseId=o.verseId AND w.ordinal=o.ordinal
       LEFT JOIN StrongCodes c ON c.id=w.codeId
       LEFT JOIN WordStepTokenExtras e
         ON e.verseId=o.verseId AND e.targetOrdinal=o.ordinal
      WHERE v.bookOrder=? AND v.chapter=? AND v.verse=?
        AND (o.isAligned=1 OR o.length=0)
      ORDER BY o.ordinal, w.identityOrder, e.sourceOrder`,
      [book, chapter, verse]
    )
  )
  return groupStrongBibleSpanRows(rows, row => row.verse).get(verse) ?? []
}

export interface StrongBibleVerseCountByBook {
  Livre: number
  versesCountByBook: number
}

export interface StrongBibleOccurrenceLocation {
  Livre: number
  Chapitre: number
  Verset: number
}

export const loadStrongBibleVersesSpans = async (
  versionId: StrongBibleVersionId,
  locations: StrongBibleOccurrenceLocation[]
): Promise<Record<string, StrongBibleSpan[]>> => {
  if (!locations.length) return {}
  await assertStrongBibleSidecarAvailable(versionId)
  const uniqueLocations = [
    ...new Map(
      locations.map(location => [
        `${location.Livre}-${location.Chapitre}-${location.Verset}`,
        location,
      ])
    ).values(),
  ]
  const locationFilters = uniqueLocations
    .map(() => '(v.bookOrder=? AND v.chapter=? AND v.verse=?)')
    .join(' OR ')
  const parameters = uniqueLocations.flatMap(location => [
    location.Livre,
    location.Chapitre,
    location.Verset,
  ])
  const rows = await withStrongBibleSidecar(versionId, database =>
    database.getAllAsync<StrongBibleSpanRow & { bookOrder: number; chapter: number }>(
      `SELECT v.bookOrder, v.chapter, v.verse,
            o.ordinal, o.startOffset, o.length,
            w.identityOrder, c.kind, c.code,
            o.stepTokenId AS primaryStepTokenId,
            e.sourceOrder, e.stepTokenId AS extraStepTokenId
       FROM Verses v
       JOIN WordSpans o ON o.verseId=v.id
       LEFT JOIN WordStrongCodes w
         ON w.verseId=o.verseId AND w.ordinal=o.ordinal
       LEFT JOIN StrongCodes c ON c.id=w.codeId
       LEFT JOIN WordStepTokenExtras e
         ON e.verseId=o.verseId AND e.targetOrdinal=o.ordinal
      WHERE (${locationFilters}) AND (o.isAligned=1 OR o.length=0)
      ORDER BY v.bookOrder, v.chapter, v.verse, o.ordinal, w.identityOrder, e.sourceOrder`,
      parameters
    )
  )
  return Object.fromEntries(
    groupStrongBibleSpanRows(rows, row => `${row.bookOrder}-${row.chapter}-${row.verse}`)
  )
}

export interface StrongBibleOccurrencePage {
  limit?: number
  cursor?: string
  allBooks?: boolean
  lexemeId?: number
}

export interface StrongBibleOccurrenceLocationPage {
  locations: StrongBibleOccurrenceLocation[]
  identity?: ResolvedStrongBibleIdentity
  nextCursor?: string
}

export interface StrongBibleLemmaStat {
  id: number
  lemma: string
  partOfSpeech: string
  occurrenceCount: number
}

export const loadStrongBibleVerseCountsByBook = async (
  versionId: StrongBibleVersionId,
  referenceBook: number,
  reference: string | number
): Promise<StrongBibleVerseCountByBook[]> => {
  return (await loadStrongBibleVerseCountsByBookResult(versionId, referenceBook, reference)).counts
}

export const loadStrongBibleVerseCountsByBookResult = async (
  versionId: StrongBibleVersionId,
  referenceBook: number,
  reference: string | number
): Promise<{
  counts: StrongBibleVerseCountByBook[]
  identity?: ResolvedStrongBibleIdentity
}> => {
  await assertStrongBibleSidecarAvailable(versionId)
  return withStrongBibleSidecar(versionId, async database => {
    const named = await resolveStrongBibleConcordanceIdentities(database, referenceBook, reference)
    if (!named) return { counts: [] }
    const { identity, ids } = named
    const counts = await database.getAllAsync<StrongBibleVerseCountByBook>(
      `SELECT v.bookOrder AS Livre, COUNT(DISTINCT v.id) AS versesCountByBook
     FROM WordStrongCodes w
     JOIN Verses v ON v.id=w.verseId
     WHERE w.codeId IN (${placeholders(ids)})
     GROUP BY v.bookOrder
     ORDER BY v.bookOrder`,
      ids
    )
    return { counts, identity }
  })
}

export const loadStrongBibleOccurrenceLocations = async (
  versionId: StrongBibleVersionId,
  book: number,
  reference: string | number,
  page: StrongBibleOccurrencePage = {}
): Promise<StrongBibleOccurrenceLocationPage> => {
  await assertStrongBibleSidecarAvailable(versionId)
  return withStrongBibleSidecar(versionId, async database => {
    const named = await resolveStrongBibleConcordanceIdentities(database, book, reference)
    if (!named) return { locations: [] }
    const { identity, ids } = named
    const occurrenceMatch =
      page.lexemeId == null
        ? `EXISTS (
           SELECT 1 FROM WordStrongCodes w
            WHERE w.codeId IN (${placeholders(ids)}) AND w.verseId=v.id
         )`
        : `EXISTS (
           SELECT 1
             FROM WordStrongCodes w
             JOIN WordSpans s ON s.verseId=w.verseId AND s.ordinal=w.ordinal
            WHERE w.codeId IN (${placeholders(ids)}) AND w.verseId=v.id AND s.lexemeId=?
         )`
    const filters = [occurrenceMatch]
    const parameters: number[] = [...ids]
    if (page.lexemeId != null) parameters.push(page.lexemeId)
    if (!page.allBooks) {
      filters.push('v.bookOrder=?')
      parameters.push(book)
    }
    const cursor = decodeStrongBibleOccurrenceCursor(page.cursor)
    if (cursor) {
      filters.push(
        '(v.bookOrder>? OR (v.bookOrder=? AND v.chapter>?) OR (v.bookOrder=? AND v.chapter=? AND v.verse>?))'
      )
      parameters.push(
        cursor.book,
        cursor.book,
        cursor.chapter,
        cursor.book,
        cursor.chapter,
        cursor.verse
      )
    }
    const limit = Math.max(1, page.limit ?? 100)
    const rows = await database.getAllAsync<StrongBibleOccurrenceLocation>(
      `SELECT
       v.bookOrder AS Livre,
       v.chapter AS Chapitre,
       v.verse AS Verset
     FROM Verses v
     WHERE ${filters.join(' AND ')}
     ORDER BY v.bookOrder, v.chapter, v.verse
     LIMIT ?`,
      [...parameters, limit + 1]
    )
    const locations = rows.slice(0, limit)
    const lastLocation = locations.at(-1)
    return {
      locations,
      identity,
      ...(rows.length > limit && lastLocation
        ? {
            nextCursor: encodeStrongBibleOccurrenceCursor({
              book: lastLocation.Livre,
              chapter: lastLocation.Chapitre,
              verse: lastLocation.Verset,
            }),
          }
        : {}),
    }
  })
}

export const loadStrongBibleLemmaStats = async (
  versionId: StrongBibleVersionId,
  book: number,
  reference: string | number
): Promise<StrongBibleLemmaStat[]> => {
  return (await loadStrongBibleLemmaStatsResult(versionId, book, reference)).lemmas
}

export const loadStrongBibleLemmaStatsResult = async (
  versionId: StrongBibleVersionId,
  book: number,
  reference: string | number
): Promise<{
  lemmas: StrongBibleLemmaStat[]
  identity?: ResolvedStrongBibleIdentity
}> => {
  await assertStrongBibleSidecarAvailable(versionId)
  return withStrongBibleSidecar(versionId, async database => {
    const named = await resolveStrongBibleConcordanceIdentities(database, book, reference)
    if (!named) return { lemmas: [] }
    const { identity, ids } = named
    const lemmas = await database.getAllAsync<StrongBibleLemmaStat>(
      `SELECT l.id, l.lemma, l.partOfSpeech, COUNT(DISTINCT s.verseId) AS occurrenceCount
       FROM WordStrongCodes w
       JOIN WordSpans s ON s.verseId=w.verseId AND s.ordinal=w.ordinal
       JOIN FrenchLexemes l ON l.id=s.lexemeId
      WHERE w.codeId IN (${placeholders(ids)})
      GROUP BY l.id, l.lemma, l.partOfSpeech
      ORDER BY occurrenceCount DESC, l.lemma`,
      ids
    )
    return { lemmas, identity }
  })
}

const assertStrongBibleSidecarAvailable = async (
  versionId: StrongBibleVersionId
): Promise<void> => {
  const availability = await getStrongBibleSidecarAvailability(versionId)
  if (availability.status !== 'available') {
    throw new Error(`STRONG_BIBLE_SIDECAR_${availability.status.toUpperCase()}:${versionId}`)
  }
}

export type ResolvedStrongBibleIdentity = {
  id: number
  kind: (typeof IDENTITY_KINDS)[number]
  code: string
}

/**
 * The identities a reference reads in the index: the first one found names the answer, and a
 * number without suffix also reads its extended Strong (Genesis 1:4 « bon » is only an eStrong
 * H2895).
 */
const resolveStrongBibleConcordanceIdentities = async (
  database: SQLiteDatabase,
  book: number,
  reference: string | number
): Promise<{ identity: ResolvedStrongBibleIdentity; ids: number[] } | undefined> => {
  const candidates = getStrongBibleConcordanceCandidates(book, reference)
  if (candidates.length === 0) return undefined
  const rows = await database.getAllAsync<{ id: number; kind: number; code: string }>(
    `SELECT id, kind, code FROM StrongCodes WHERE ${candidates
      .map(() => '(kind=? AND code=?)')
      .join(' OR ')}`,
    candidates.flatMap(candidate => [candidate.kind, candidate.code])
  )
  const found = pickStrongBibleConcordanceIdentities(book, reference, candidate =>
    rows.find(row => row.kind === candidate.kind && row.code === candidate.code)
  ).flatMap(row => {
    const kind = IDENTITY_KINDS[row.kind]
    return kind ? [{ id: row.id, kind, code: row.code }] : []
  })
  const [identity] = found
  return identity ? { identity, ids: found.map(({ id }) => id) } : undefined
}

export const resolveStrongBibleConcordanceIdentity = async (
  database: SQLiteDatabase,
  book: number,
  reference: string | number
): Promise<ResolvedStrongBibleIdentity | undefined> =>
  (await resolveStrongBibleConcordanceIdentities(database, book, reference))?.identity

const placeholders = (values: readonly unknown[]) => values.map(() => '?').join(',')

export const getResolvedStrongBibleConcordanceIdentity = async (
  versionId: StrongBibleVersionId,
  book: number,
  reference: string | number
): Promise<ResolvedStrongBibleIdentity | undefined> => {
  await assertStrongBibleSidecarAvailable(versionId)
  return withStrongBibleSidecar(versionId, database =>
    resolveStrongBibleConcordanceIdentity(database, book, reference)
  )
}

const withStrongBibleSidecar = <Result>(
  versionId: StrongBibleVersionId,
  operation: (database: SQLiteDatabase) => Promise<Result>
) => strongBibleConnections.use(versionId, operation)

const readMetadata = async (database: SQLiteDatabase): Promise<StrongBibleSidecarMetadata> => {
  const rows = await database.getAllAsync<{ key: string; value: string }>(
    'SELECT key, value FROM ResourceMetadata'
  )
  const metadata = Object.fromEntries(rows.map(({ key, value }) => [key, value]))
  return {
    applicationVersionId: metadata.applicationVersionId ?? '',
    datasetId: metadata.datasetId ?? '',
    textRevision: metadata.textRevision ?? '',
    textSha256: metadata.textSha256 ?? '',
    strongRevision: metadata.strongRevision ?? '',
    schemaVersion: Number(metadata.schemaVersion ?? 0),
    reverseInterlinearSchemaVersion: metadata.reverseInterlinearSchemaVersion
      ? Number(metadata.reverseInterlinearSchemaVersion)
      : undefined,
    reverseInterlinearStepRevision: metadata.reverseInterlinearStepRevision,
    reverseInterlinearStepTextSha256: metadata.reverseInterlinearStepTextSha256,
    reverseInterlinearCompatibleRuntimeSha256s: parseStringArray(
      metadata.reverseInterlinearCompatibleRuntimeSha256s
    ),
  }
}

const verifyExtractedStrongBibleSidecar = async (
  versionId: StrongBibleVersionId,
  directory: string,
  entry: string,
  baseMetadata: Pick<StrongBibleSidecarMetadata, 'textRevision' | 'textSha256'>
): Promise<void> => {
  const database = await openSQLiteDatabase(entry, { useNewConnection: true }, directory)
  try {
    const snapshot = await readStrongBibleSidecarSnapshot(database)
    const expected = getExpectedSidecar(versionId, snapshot)
    if (
      classifyStrongBibleSidecarMetadata(snapshot.metadata, expected, baseMetadata) ===
      'incompatible'
    ) {
      // The revisions tell an older installed text from a text installed without a record.
      throw Object.assign(new Error(`STRONG_BIBLE_BASE_REVISION_INCOMPATIBLE:${versionId}`), {
        diagnostic: {
          installedTextRevision: baseMetadata.textRevision || 'unknown',
          indexTextRevision: snapshot.metadata.textRevision,
        },
      })
    }
    validateStrongBibleSidecarSnapshot(snapshot, expected)
  } finally {
    await database.closeAsync()
  }
}

const readStrongBibleSidecarSnapshot = async (
  database: SQLiteDatabase
): Promise<StrongBibleSidecarSnapshot> => {
  const integrity = await database.getFirstAsync<{ integrity_check: string }>(
    'PRAGMA integrity_check'
  )
  const metadata = await readMetadata(database)
  const counts = await database.getFirstAsync<StrongBibleSidecarCounts>(
    `SELECT
       (SELECT COUNT(*) FROM Verses) AS verseCount,
       (SELECT COUNT(*) FROM WordSpans) AS occurrenceCount,
       (SELECT COUNT(*) FROM WordSpans WHERE isAligned=0) AS unalignedOccurrenceCount,
       (SELECT COUNT(*) FROM WordStrongCodes) AS identityCount,
       (SELECT COUNT(*) FROM WordSpans WHERE lexemeId IS NOT NULL) AS lexemeAssignmentCount,
       (SELECT COUNT(*) FROM FrenchLexemes) AS lexemeCount`
  )
  const requiredTableNames = [
    'Verses',
    'WordSpans',
    'StrongCodes',
    'WordStrongCodes',
    'FrenchLexemes',
    'WordStepTokenExtras',
  ] as const
  const tableColumns = Object.fromEntries(
    await Promise.all(
      requiredTableNames.map(async tableName => {
        const columns = await database.getAllAsync<{ name: string }>(
          `PRAGMA table_info(${tableName})`
        )
        return [tableName, columns.map(column => column.name)] as const
      })
    )
  )
  const indexes = Object.fromEntries(
    await Promise.all(
      ['Verses', 'StrongCodes', 'WordStrongCodes'].map(async tableName => {
        const indexRows = await database.getAllAsync<{ name: string }>(
          `PRAGMA index_list("${tableName}")`
        )
        const indexColumns = await Promise.all(
          indexRows.map(async ({ name }) => {
            const columns = await database.getAllAsync<{ name: string }>(
              `PRAGMA index_info("${name.replaceAll('"', '""')}")`
            )
            return columns.map(column => column.name)
          })
        )
        return [tableName, indexColumns] as const
      })
    )
  )
  if (!counts) throw new Error('STRONG_BIBLE_COUNT_MISSING')
  return {
    integrity: integrity?.integrity_check ?? '',
    metadata,
    counts,
    tableColumns,
    indexes,
  }
}

const parseStringArray = (value?: string): string[] | undefined => {
  if (!value) return undefined
  try {
    const parsed = JSON.parse(value) as unknown
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : undefined
  } catch {
    return undefined
  }
}

const getExpectedSidecar = (
  versionId: StrongBibleVersionId,
  snapshot: StrongBibleSidecarSnapshot
): ExpectedStrongBibleSidecar => {
  // The index names its own text and revision; the reader brings only its schema contracts.
  return {
    applicationVersionId: versionId,
    datasetId: getStrongDatasetId(versionId) ?? '',
    textRevision: snapshot.metadata.textRevision,
    textSha256: snapshot.metadata.textSha256,
    strongRevision: snapshot.metadata.strongRevision,
    schemaVersion: STRONG_BIBLE_INDEX_MIN_SCHEMA_VERSION,
    ...snapshot.counts,
    reverseInterlinearSchemaVersion: REVERSE_INTERLINEAR_MIN_SCHEMA_VERSION,
  }
}

const activateStrongBibleSidecar = async (
  versionId: StrongBibleVersionId,
  extractedPath: string,
  beforeCommit?: () => void | Promise<void>
): Promise<void> => {
  const directory = getStrongBibleSidecarDirectory()
  await FileSystem.makeDirectoryAsync(directory, { intermediates: true })
  const destinationPath = getStrongBibleSidecarPath(versionId)
  await strongBibleConnections.withExclusiveAccess(versionId, async () => {
    validatedSidecars.delete(versionId)
    await installAtomicResourceFile({
      candidatePath: extractedPath,
      destinationPath,
      afterSwap: beforeCommit,
    })
  })
}
