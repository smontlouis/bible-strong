import * as Schema from 'effect/Schema'

import type { Verse } from '~common/types'
import type { BibleVersionCoverage } from '~helpers/biblesDb'
import type { BibleRecoveryAction } from '~helpers/bibleErrors'
import type { ResourceAccessErrorDiagnostics } from './resourceAccessError'
import { resourceAccessErrorFromHttpResponse } from './resourceAccessError'
import { warnAboutRecoverableResourceIntegrity } from './recoverableIntegrity'
import {
  BibleChapterDto,
  BibleChaptersDto,
  BibleVerseTextsDto,
  BibleVersionCoverageDto,
  parseBibleVerseKey,
} from './bibleChapterContract'
import { resolveHybridResourceSource, type HybridResourceSource } from './hybridResourcePolicy'
import { canonicalListParameter } from '~helpers/canonicalListParameter'
import { compareText } from '~helpers/compareText'

export type BibleChapterUnavailableReason =
  | 'publication-not-available'
  | 'chapter-not-available'
  | 'verses-not-available'
  | 'offline-copy-invalid'
  | 'resource-unsupported'
  | 'network-offline'
  | 'temporary-unavailable'
  | 'integrity-failure'

export type BibleChapterSourceResult =
  | {
      status: 'available'
      verses: Verse[]
      presentation?: 'canonical' | 'legacy-sidecars'
      textRevision?: string
      textSha256?: string
    }
  | {
      status: 'unavailable'
      reason: BibleChapterUnavailableReason
      recoveries?: BibleRecoveryAction[]
      diagnostics?: ResourceAccessErrorDiagnostics
    }

export type BibleChapterAdapter = {
  loadChapter: (version: string, book: number, chapter: number) => Promise<BibleChapterSourceResult>
  loadChapters?: (
    versions: string[],
    book: number,
    chapter: number
  ) => Promise<BibleChapterSourceResult[]>
  loadCoverage: (version: string) => Promise<BibleCoverageSourceResult>
  loadVerseTexts?: (
    version: string,
    verseKeys: string[],
    shouldCancel?: () => boolean
  ) => Promise<BibleVerseTextsSourceResult>
}

export type BibleVerseTextsSourceResult =
  | {
      status: 'available'
      texts: Record<string, string>
      textRevision?: string
      textSha256?: string
    }
  | {
      status: 'unavailable'
      reason: BibleChapterUnavailableReason
      recoveries?: BibleRecoveryAction[]
      diagnostics?: ResourceAccessErrorDiagnostics
    }

export type BibleCoverageSourceResult =
  | {
      status: 'available'
      coverage: BibleVersionCoverage
      textRevision?: string
      textSha256?: string
    }
  | {
      status: 'unavailable'
      reason: BibleChapterUnavailableReason
      diagnostics?: ResourceAccessErrorDiagnostics
    }

export const isUsableBibleCoverage = (result: BibleCoverageSourceResult) =>
  result.status === 'available' && result.coverage.books.length > 0

export class BibleVerseTextSourceError extends Error {
  constructor(
    public readonly reason: BibleChapterUnavailableReason,
    public readonly recoveries?: BibleRecoveryAction[],
    public readonly diagnostics?: ResourceAccessErrorDiagnostics
  ) {
    super(reason)
    this.name = 'BibleVerseTextSourceError'
  }
}

export const loadVerseTextsFromChapterAdapter = async (
  adapter: BibleChapterAdapter,
  version: string,
  verseKeys: string[],
  shouldCancel?: () => boolean,
  expectedTextRevision?: string,
  expectedTextSha256?: string,
  /** Read instead when `adapter` holds another text than the one expected. */
  matchingTextAdapter?: BibleChapterAdapter
): Promise<Record<string, string>> => {
  const loadMatchingTexts = async () => {
    if (!matchingTextAdapter) return undefined
    try {
      return await loadVerseTextsFromChapterAdapter(
        matchingTextAdapter,
        version,
        verseKeys,
        shouldCancel,
        expectedTextRevision,
        expectedTextSha256
      )
    } catch {
      return undefined
    }
  }
  if (adapter.loadVerseTexts) {
    const selection = await adapter.loadVerseTexts(version, verseKeys, shouldCancel)
    if (selection.status === 'unavailable') {
      throw new BibleVerseTextSourceError(
        selection.reason,
        selection.recoveries,
        selection.diagnostics
      )
    }
    const revisionMismatch =
      (expectedTextRevision !== undefined && selection.textRevision !== expectedTextRevision) ||
      (expectedTextSha256 !== undefined && selection.textSha256 !== expectedTextSha256)
    const requestedVerseKeys = verseKeys.filter(verseKey => parseBibleVerseKey(verseKey))
    const missingVerseKeys = requestedVerseKeys.filter(
      verseKey => selection.texts[verseKey] === undefined
    )
    if (revisionMismatch || missingVerseKeys.length) {
      warnAboutRecoverableResourceIntegrity('bible-verse-text-selection-incomplete', {
        version,
        revisionMismatch,
        missingVerseKeys,
      })
    }
    return (revisionMismatch ? await loadMatchingTexts() : undefined) ?? selection.texts
  }

  const chapters = new Map<string, { book: number; chapter: number; verseKeys: string[] }>()

  for (const verseKey of verseKeys) {
    const location = parseBibleVerseKey(verseKey)
    if (!location) continue
    const { book, chapter } = location
    const chapterKey = `${book}-${chapter}`
    const group = chapters.get(chapterKey) ?? { book, chapter, verseKeys: [] }
    group.verseKeys.push(verseKey)
    chapters.set(chapterKey, group)
  }

  const result: Record<string, string> = {}
  let revisionMismatch = false
  for (const group of chapters.values()) {
    if (shouldCancel?.()) return result
    const chapterResult = await adapter.loadChapter(version, group.book, group.chapter)
    if (chapterResult.status !== 'available') {
      throw new BibleVerseTextSourceError(
        chapterResult.reason,
        chapterResult.recoveries,
        chapterResult.diagnostics
      )
    }
    if (
      (expectedTextRevision !== undefined && chapterResult.textRevision !== expectedTextRevision) ||
      (expectedTextSha256 !== undefined && chapterResult.textSha256 !== expectedTextSha256)
    ) {
      revisionMismatch = true
    }

    const requestedKeys = new Set(group.verseKeys)
    for (const verse of chapterResult.verses) {
      const verseKey = `${verse.Livre}-${verse.Chapitre}-${verse.Verset}`
      if (requestedKeys.has(verseKey)) result[verseKey] = verse.Texte
    }
  }

  const requestedVerseKeys = [...chapters.values()].flatMap(group => group.verseKeys)
  const missingVerseKeys = requestedVerseKeys.filter(verseKey => result[verseKey] === undefined)
  if (revisionMismatch || missingVerseKeys.length) {
    warnAboutRecoverableResourceIntegrity('bible-verse-text-selection-incomplete', {
      version,
      revisionMismatch,
      missingVerseKeys,
    })
  }

  return (revisionMismatch ? await loadMatchingTexts() : undefined) ?? result
}

export const createHybridBibleChapterAdapter = ({
  offline,
  online,
  remotelyReadableVersions,
  isOnline = async () => true,
}: {
  offline: BibleChapterAdapter
  online: BibleChapterAdapter
  remotelyReadableVersions?: ReadonlySet<string>
  isOnline?: () => Promise<boolean>
}): BibleChapterAdapter => {
  const getSource = (version: string) =>
    resolveHybridResourceSource({
      localAvailable: false,
      remotelyReadable: remotelyReadableVersions?.has(version) ?? true,
      isOnline,
    })
  const blockedResult = <T extends BibleChapterSourceResult | BibleVerseTextsSourceResult>(
    local: T,
    source: HybridResourceSource
  ): T | { status: 'unavailable'; reason: 'network-offline' } =>
    local.status === 'unavailable' && local.reason === 'offline-copy-invalid'
      ? local
      : source === 'offline'
        ? { status: 'unavailable', reason: 'network-offline' }
        : local

  return {
    async loadChapters(versions, book, chapter) {
      const localResults = await Promise.all(
        versions.map(version => offline.loadChapter(version, book, chapter))
      )
      const results = [...localResults]
      const remoteIndexes: number[] = []
      for (const [index, local] of localResults.entries()) {
        if (local.status === 'available' || local.reason === 'chapter-not-available') continue
        const source = await getSource(versions[index])
        if (source === 'remote') remoteIndexes.push(index)
        else results[index] = blockedResult(local, source)
      }
      if (!remoteIndexes.length) return results
      const remoteVersions = remoteIndexes.map(index => versions[index])
      const remoteResults = online.loadChapters
        ? await online.loadChapters(remoteVersions, book, chapter)
        : await Promise.all(
            remoteVersions.map(version => online.loadChapter(version, book, chapter))
          )
      remoteIndexes.forEach((index, remoteIndex) => {
        const local = localResults[index]
        const remote = remoteResults[remoteIndex]
        results[index] =
          remote.status === 'available' || remote.reason === 'chapter-not-available'
            ? remote
            : local.status === 'unavailable' && local.reason === 'offline-copy-invalid'
              ? local
              : remote
      })
      return results
    },
    async loadVerseTexts(version, verseKeys, shouldCancel) {
      const local = offline.loadVerseTexts
        ? await offline.loadVerseTexts(version, verseKeys, shouldCancel)
        : undefined
      if (local?.status === 'available' || local?.reason === 'verses-not-available') return local

      const source = await getSource(version)
      if (source !== 'remote' && local) return blockedResult(local, source)
      if (source !== 'remote') return { status: 'unavailable', reason: 'resource-unsupported' }

      const remote = online.loadVerseTexts
        ? await online.loadVerseTexts(version, verseKeys, shouldCancel)
        : undefined
      if (remote?.status === 'available' || remote?.reason === 'verses-not-available') return remote
      if (local?.reason === 'offline-copy-invalid') {
        return {
          status: 'unavailable',
          reason: 'offline-copy-invalid',
          recoveries: ['manage-offline-copies', 'reset-offline-store'],
        }
      }
      return remote ?? local ?? { status: 'unavailable', reason: 'resource-unsupported' }
    },
    async loadChapter(version, book, chapter) {
      const local = await offline.loadChapter(version, book, chapter)
      if (local.status === 'available' || local.reason === 'chapter-not-available') return local

      const source = await getSource(version)
      if (source !== 'remote') return blockedResult(local, source)

      const remote = await online.loadChapter(version, book, chapter)
      if (remote.status === 'available') return remote
      if (remote.reason === 'chapter-not-available') return remote
      if (local.reason === 'offline-copy-invalid') {
        return {
          status: 'unavailable',
          reason: 'offline-copy-invalid',
          recoveries: ['manage-offline-copies', 'reset-offline-store'],
        }
      }
      if (remote.reason === 'resource-unsupported') return remote
      return remote
    },
    async loadCoverage(version) {
      const local = await offline.loadCoverage(version)
      if (isUsableBibleCoverage(local)) return local
      const source = await getSource(version)
      if (source !== 'remote') {
        return local.status === 'unavailable' && source === 'offline'
          ? { status: 'unavailable', reason: 'network-offline' }
          : local
      }
      const remote = await online.loadCoverage(version)
      if (remote.status === 'available') return remote
      return local.status === 'unavailable' && local.reason === 'offline-copy-invalid'
        ? local
        : remote
    },
  }
}

type HttpBibleChapterAdapterOptions = {
  baseUrl: string
  fetcher?: typeof fetch
  isOnline: () => Promise<boolean>
  /** Explains a request that failed without a response; defaults to the online gate. */
  isOfflineFailure?: () => Promise<boolean>
  timeoutMs?: number
}

const normalizeBaseUrl = (value: string) => value.replace(/\/+$/, '')

export const getConfiguredResourceApiBaseUrl = (value: string | undefined): string | undefined => {
  if (!value) return undefined
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
      ? normalizeBaseUrl(url.toString())
      : undefined
  } catch {
    return undefined
  }
}

export const getDevelopmentResourceApiBaseUrl = (
  platform: 'ios' | 'android' | 'web'
): string | undefined => {
  if (platform === 'ios') return 'http://127.0.0.1:8787'
  if (platform === 'android') return 'http://10.0.2.2:8787'
  return undefined
}

const problemReason = (status: number, code: unknown): BibleChapterUnavailableReason => {
  if (status === 404 && code === 'BIBLE_CHAPTER_NOT_FOUND') return 'chapter-not-available'
  if (status === 404 && code === 'BIBLE_VERSES_NOT_FOUND') return 'verses-not-available'
  if (status === 404 && code === 'BIBLE_UNSUPPORTED') return 'resource-unsupported'
  return 'temporary-unavailable'
}

// A batch refused for what it asks (400, 404: one version the server does not publish) or
// answered unreadably is read again version by version, so the other columns still load. When
// the server or the network fails (5xx, 401, 403, 429, timeout, offline) each version would
// fail the same way: the failure is given to every column instead of multiplying the requests.
const isRejectedBatch = (result: {
  reason: BibleChapterUnavailableReason
  diagnostics?: ResourceAccessErrorDiagnostics
}) =>
  result.reason === 'integrity-failure' ||
  result.diagnostics?.httpStatus === 400 ||
  result.diagnostics?.httpStatus === 404

const compareVerseKeys = (left: string, right: string) => {
  const a = parseBibleVerseKey(left)!
  const b = parseBibleVerseKey(right)!
  return a.book - b.book || a.chapter - b.chapter || a.verse - b.verse || compareText(left, right)
}

const toVerse = (
  book: number,
  chapter: number,
  revision: string,
  verse: BibleChapterDto['verses'][number]
): Verse => ({
  Livre: book,
  Chapitre: chapter,
  Verset: verse.number,
  Texte: verse.text,
  TextRevision: revision,
  StartTags: verse.presentation.startTags.map(tag => ({
    ...tag,
    ...(tag.attributes ? { attributes: { ...tag.attributes } } : {}),
  })),
  Layout: verse.presentation.layout.map(event => ({
    ...event,
    ...(event.attributes ? { attributes: { ...event.attributes } } : {}),
  })),
  Notes: verse.presentation.notes.map(note => ({ ...note })),
  Headings: verse.presentation.headings.map(heading => ({
    ...heading,
    ...(heading.attributes ? { attributes: { ...heading.attributes } } : {}),
  })),
})

export const createHttpBibleChapterAdapter = ({
  baseUrl,
  fetcher = fetch,
  isOnline,
  isOfflineFailure = async () => !(await isOnline()),
  timeoutMs = 10_000,
}: HttpBibleChapterAdapterOptions): BibleChapterAdapter => {
  const normalizedBaseUrl = normalizeBaseUrl(baseUrl)
  const requestResource = async <Value>(
    path: string,
    decode: (payload: unknown) => Value
  ): Promise<
    | { status: 'success'; value: Value }
    | {
        status: 'unavailable'
        reason: BibleChapterUnavailableReason
        diagnostics?: ResourceAccessErrorDiagnostics
      }
  > => {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const response = await fetcher(`${normalizedBaseUrl}${path}`, {
        headers: { accept: 'application/json' },
        signal: controller.signal,
      })
      const payload: unknown = await response.json().catch(() => undefined)
      if (!response.ok) {
        const code =
          payload && typeof payload === 'object' && 'code' in payload ? payload.code : undefined
        const reason = problemReason(response.status, code)
        const resourceCode =
          reason === 'resource-unsupported'
            ? 'RESOURCE_UNSUPPORTED'
            : reason === 'chapter-not-available' || reason === 'verses-not-available'
              ? 'NOT_FOUND'
              : 'TEMPORARY_UNAVAILABLE'
        const error = resourceAccessErrorFromHttpResponse(resourceCode, response, code)
        return {
          status: 'unavailable',
          reason,
          diagnostics: {
            ...(error.httpStatus === undefined ? {} : { httpStatus: error.httpStatus }),
            ...(error.requestId === undefined ? {} : { requestId: error.requestId }),
            ...(error.retryAfterSeconds === undefined
              ? {}
              : { retryAfterSeconds: error.retryAfterSeconds }),
            ...(error.serverCode === undefined ? {} : { serverCode: error.serverCode }),
          },
        }
      }
      try {
        return { status: 'success', value: decode(payload) }
      } catch {
        return { status: 'unavailable', reason: 'integrity-failure' }
      }
    } catch {
      return {
        status: 'unavailable',
        reason: (await isOfflineFailure()) ? 'network-offline' : 'temporary-unavailable',
      }
    } finally {
      clearTimeout(timeout)
    }
  }

  return {
    async loadChapters(versions, book, chapter) {
      if (!versions.length) return []
      const params = new URLSearchParams({
        // The same set of versions gives the same address whatever the order of the columns,
        // so the edge cache serves it to every reader; the answer is matched back by version.
        versions: canonicalListParameter(versions).join(','),
        book: String(book),
        chapter: String(chapter),
      })
      const result = await requestResource(
        `/v1/bibles/chapters?${params}`,
        Schema.decodeUnknownSync(BibleChaptersDto)
      )
      if (result.status === 'unavailable') {
        if (!isRejectedBatch(result)) return versions.map(() => result)
        return Promise.all(versions.map(version => this.loadChapter(version, book, chapter)))
      }
      const chaptersByVersion = new Map(
        result.value.chapters.map(value => [value.resource.versionId, value])
      )
      return Promise.all(
        versions.map(version => {
          const decoded = chaptersByVersion.get(version)
          if (!decoded || decoded.book !== book || decoded.chapter !== chapter) {
            return this.loadChapter(version, book, chapter)
          }
          return {
            status: 'available' as const,
            presentation: 'canonical' as const,
            textRevision: decoded.resource.textRevision ?? decoded.resource.revision,
            ...(decoded.resource.textSha256 ? { textSha256: decoded.resource.textSha256 } : {}),
            verses: decoded.verses.map(verse =>
              toVerse(
                book,
                chapter,
                decoded.resource.textRevision ?? decoded.resource.revision,
                verse
              )
            ),
          }
        })
      )
    },
    async loadVerseTexts(version, verseKeys, shouldCancel) {
      // In reading order, so that the same selection always gives the same addresses.
      const references = [...new Set(verseKeys.filter(key => parseBibleVerseKey(key)))].sort(
        compareVerseKeys
      )
      if (!references.length || shouldCancel?.()) return { status: 'available', texts: {} }

      const texts: Record<string, string> = {}
      let textRevision: string | undefined
      let textSha256: string | undefined
      for (let offset = 0; offset < references.length; offset += 200) {
        if (shouldCancel?.()) return { status: 'available', texts: {} }
        const batch = references.slice(offset, offset + 200)
        const result = await requestResource(
          `/v1/bibles/${encodeURIComponent(version)}/verses?references=${batch.join(',')}`,
          Schema.decodeUnknownSync(BibleVerseTextsDto)
        )
        if (result.status === 'unavailable') return result
        const decoded = result.value
        if (decoded.resource.versionId !== version) {
          return { status: 'unavailable', reason: 'integrity-failure' }
        }
        const revision = decoded.resource.textRevision ?? decoded.resource.revision
        if (
          (textRevision !== undefined && revision !== textRevision) ||
          (textSha256 !== undefined && decoded.resource.textSha256 !== textSha256)
        ) {
          warnAboutRecoverableResourceIntegrity('bible-verse-text-batch-revision-mismatch', {
            version,
            batchOffset: offset,
            previousTextRevision: textRevision,
            receivedTextRevision: revision,
          })
        }
        textRevision ??= revision
        textSha256 ??= decoded.resource.textSha256
        const requestedReferences = new Set(batch)
        const omittedVerseKeys: string[] = []
        for (const verse of decoded.verses) {
          const key = `${verse.book}-${verse.chapter}-${verse.number}`
          if (!requestedReferences.has(key)) {
            omittedVerseKeys.push(key)
            continue
          }
          texts[key] = verse.text
        }
        if (omittedVerseKeys.length) {
          warnAboutRecoverableResourceIntegrity('bible-verse-text-unrequested-rows', {
            version,
            batchOffset: offset,
            omittedVerseKeys,
          })
        }
      }
      return { status: 'available', texts, textRevision, textSha256 }
    },
    async loadChapter(version, book, chapter) {
      const result = await requestResource(
        `/v1/bibles/${encodeURIComponent(version)}/books/${book}/chapters/${chapter}`,
        Schema.decodeUnknownSync(BibleChapterDto)
      )
      if (result.status === 'unavailable') return result
      const decoded = result.value
      if (
        decoded.resource.versionId !== version ||
        decoded.book !== book ||
        decoded.chapter !== chapter
      ) {
        return { status: 'unavailable', reason: 'integrity-failure' }
      }
      return {
        status: 'available',
        presentation: 'canonical',
        textRevision: decoded.resource.textRevision ?? decoded.resource.revision,
        ...(decoded.resource.textSha256 ? { textSha256: decoded.resource.textSha256 } : {}),
        verses: decoded.verses.map(verse =>
          toVerse(
            decoded.book,
            decoded.chapter,
            decoded.resource.textRevision ?? decoded.resource.revision,
            verse
          )
        ),
      }
    },
    async loadCoverage(version) {
      const result = await requestResource(
        `/v1/bibles/${encodeURIComponent(version)}/coverage`,
        Schema.decodeUnknownSync(BibleVersionCoverageDto)
      )
      if (result.status === 'unavailable') return result
      const decoded = result.value
      if (decoded.resource.versionId !== version) {
        return { status: 'unavailable', reason: 'integrity-failure' }
      }
      return {
        status: 'available',
        textRevision: decoded.resource.textRevision ?? decoded.resource.revision,
        ...(decoded.resource.textSha256 ? { textSha256: decoded.resource.textSha256 } : {}),
        coverage: {
          canon: {
            id: decoded.canon.id,
            orderedBooks: [...decoded.canon.orderedBooks],
          },
          versification: decoded.versification,
          books: [...decoded.books],
          chaptersByBook: Object.fromEntries(
            Object.entries(decoded.chaptersByBook).map(([book, chapters]) => [
              Number(book),
              [...chapters],
            ])
          ),
          verseCountByBookChapter: { ...decoded.verseCountByBookChapter },
        },
      }
    },
  }
}

export const unavailableHttpBibleChapterAdapter: BibleChapterAdapter = {
  loadVerseTexts: async () => ({ status: 'unavailable', reason: 'resource-unsupported' }),
  loadChapter: async () => ({ status: 'unavailable', reason: 'resource-unsupported' }),
  loadCoverage: async () => ({ status: 'unavailable', reason: 'resource-unsupported' }),
}
