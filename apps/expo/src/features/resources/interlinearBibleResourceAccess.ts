import * as Schema from 'effect/Schema'

import type { ResourceLanguage } from '~helpers/databaseTypes'
import {
  loadInterlinearChapterTokens,
  type InterlinearChapterTokens,
  type InterlinearSidecarAvailability,
  type InterlinearToken,
} from '~helpers/interlinearBibleSidecar'
import { getRegisteredInterlinearAvailability } from './resourceAvailability'
import type { BibleChapterAdapter, BibleChapterSourceResult } from './bibleChapterSource'
import {
  InterlinearBibleChapterDto,
  InterlinearBibleCountsDto,
  InterlinearBibleCoverageDto,
  InterlinearBibleOccurrencesDto,
} from './interlinearBibleContract'
import {
  localInterlinearConcordance,
  type InterlinearConcordanceSource,
} from './interlinearConcordance'
import {
  mapLocalResourceError,
  ResourceAccessError,
  resourceAccessErrorFromBibleChapterUnavailable,
  resourceAccessErrorFromHttpResponse,
} from './resourceAccessError'
import { warnAboutRecoverableResourceIntegrity } from './recoverableIntegrity'

export { isInterlinearTextMatch, resolveInterlinearBaseText } from './interlinearTextPairing'

/** Tokens of one chapter, with the text they were built for: they are laid on no other text. */
export type InterlinearChapterTokensPayload = {
  tokensByVerse: InterlinearChapterTokens
  textRevision?: string
  textSha256?: string
}

export type InterlinearChapterRequest = { book: number; chapter: number }

export interface InterlinearBibleResourceAdapter extends InterlinearConcordanceSource {
  getAvailability: (locale: ResourceLanguage) => Promise<InterlinearSidecarAvailability>
  loadChapterTokens: (
    locale: ResourceLanguage,
    request: InterlinearChapterRequest
  ) => Promise<InterlinearChapterTokensPayload>
  /** The BHG chapter as read online, for tokens built for another text than the reader holds. */
  loadBaseChapter?: (request: InterlinearChapterRequest) => Promise<BibleChapterSourceResult>
}

export type InterlinearBibleResourceAccess = InterlinearBibleResourceAdapter

export const localInterlinearBibleResourceAdapter: InterlinearBibleResourceAdapter = {
  ...localInterlinearConcordance,
  getAvailability: getRegisteredInterlinearAvailability,
  async loadChapterTokens(locale, request) {
    const [tokensByVerse, availability] = await Promise.all([
      loadInterlinearChapterTokens('BHG', locale, request.book, request.chapter),
      getRegisteredInterlinearAvailability(locale),
    ])
    return {
      tokensByVerse,
      ...(availability.status === 'available'
        ? {
            textRevision: availability.textRevision,
            ...(availability.textSha256 ? { textSha256: availability.textSha256 } : {}),
          }
        : {}),
    }
  },
}

type HttpInterlinearBibleResourceAdapterOptions = {
  baseUrl: string
  fetcher?: typeof fetch
  isOnline: () => Promise<boolean>
  /** Explains a request that failed without a response; defaults to the online gate. */
  isOfflineFailure?: () => Promise<boolean>
  bibleChapterAdapter: BibleChapterAdapter
  /** Reads BHG online whatever is installed; defaults to `bibleChapterAdapter`. */
  baseChapterAdapter?: Pick<BibleChapterAdapter, 'loadChapter'>
  timeoutMs?: number
  availabilityStaleTimeMs?: number
  now?: () => number
}

const INTERLINEAR_BIBLE_AVAILABILITY_STALE_TIME_MS = 6 * 60 * 60 * 1000

const problemCode = (payload: unknown) =>
  payload && typeof payload === 'object' && 'code' in payload ? payload.code : undefined

const mapHttpFailure = (response: Response, payload: unknown): ResourceAccessError => {
  const code = problemCode(payload)
  if (response.status === 404 && code === 'INTERLINEAR_CHAPTER_NOT_FOUND') {
    return resourceAccessErrorFromHttpResponse('NOT_FOUND', response, code)
  }
  if (response.status === 404 && code === 'INTERLINEAR_UNSUPPORTED') {
    return resourceAccessErrorFromHttpResponse('RESOURCE_UNSUPPORTED', response, code)
  }
  return resourceAccessErrorFromHttpResponse('TEMPORARY_UNAVAILABLE', response, code)
}

const toInterlinearToken = (
  token: InterlinearBibleChapterDto['verses'][number]['tokens'][number]
): InterlinearToken => ({
  id: token.id,
  ordinal: token.ordinal,
  startOffset: token.startOffset,
  length: token.length,
  segments: token.segments.map(segment => ({
    ordinal: segment.ordinal,
    startOffset: segment.startOffset,
    length: segment.length,
    transliteration: segment.transliteration,
    lemma: segment.lemma,
    morphology: segment.morphology,
    gloss: segment.gloss,
    identities: segment.identities.map(identity => ({ ...identity })),
  })),
})

export const createHttpInterlinearBibleResourceAdapter = ({
  baseUrl,
  fetcher = fetch,
  isOnline,
  isOfflineFailure = async () => !(await isOnline()),
  bibleChapterAdapter,
  baseChapterAdapter = bibleChapterAdapter,
  timeoutMs = 10_000,
  availabilityStaleTimeMs = INTERLINEAR_BIBLE_AVAILABILITY_STALE_TIME_MS,
  now = Date.now,
}: HttpInterlinearBibleResourceAdapterOptions): InterlinearBibleResourceAdapter => {
  const normalizedBaseUrl = baseUrl.replace(/\/+$/, '')
  const availabilityCache = new Map<
    ResourceLanguage,
    { expiresAt: number; promise: Promise<InterlinearSidecarAvailability> }
  >()
  const get = async <A>(path: string, schema: Schema.Schema<A>): Promise<A> => {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const response = await fetcher(`${normalizedBaseUrl}${path}`, {
        headers: { accept: 'application/json' },
        signal: controller.signal,
      })
      const payload: unknown = await response.json().catch(() => undefined)
      if (!response.ok) throw mapHttpFailure(response, payload)
      try {
        return Schema.decodeUnknownSync(schema)(payload)
      } catch {
        throw new ResourceAccessError('INTEGRITY_FAILURE')
      }
    } catch (error) {
      if (error instanceof ResourceAccessError) throw error
      throw new ResourceAccessError(
        (await isOfflineFailure()) ? 'NETWORK_OFFLINE' : 'TEMPORARY_UNAVAILABLE'
      )
    } finally {
      clearTimeout(timeout)
    }
  }

  const resourcePath = (locale: ResourceLanguage) =>
    `/v1/interlinear-bibles/BHG/languages/${encodeURIComponent(locale)}`

  const loadAvailability = async (
    locale: ResourceLanguage
  ): Promise<InterlinearSidecarAvailability> => {
    try {
      const coverage = await get(`${resourcePath(locale)}/coverage`, InterlinearBibleCoverageDto)
      if (coverage.resource.language !== locale) {
        throw new ResourceAccessError('INTEGRITY_FAILURE')
      }
      const bibleCoverage = await bibleChapterAdapter.loadCoverage('BHG')
      if (bibleCoverage.status !== 'available') {
        throw resourceAccessErrorFromBibleChapterUnavailable(
          bibleCoverage.reason,
          undefined,
          bibleCoverage.diagnostics
        )
      }
      if (
        bibleCoverage.textRevision !== coverage.resource.textRevision ||
        bibleCoverage.textSha256 !== coverage.resource.textSha256
      ) {
        warnAboutRecoverableResourceIntegrity('interlinear-bible-coverage-revision-mismatch', {
          locale,
          bibleTextRevision: bibleCoverage.textRevision,
          interlinearTextRevision: coverage.resource.textRevision,
        })
      }
      return {
        status: 'available',
        locale,
        textRevision: coverage.resource.textRevision,
      }
    } catch (error) {
      if (error instanceof ResourceAccessError && error.code === 'RESOURCE_UNSUPPORTED') {
        return { status: 'missing' }
      }
      throw error
    }
  }

  const getAvailability = (locale: ResourceLanguage) => {
    const cached = availabilityCache.get(locale)
    if (cached && cached.expiresAt > now()) return cached.promise

    const promise = loadAvailability(locale).catch(error => {
      if (availabilityCache.get(locale)?.promise === promise) {
        availabilityCache.delete(locale)
      }
      throw error
    })
    availabilityCache.set(locale, {
      expiresAt: now() + availabilityStaleTimeMs,
      promise,
    })
    return promise
  }

  return {
    getAvailability,
    // The reader pairs these tokens with their text (`resolveInterlinearBaseText`): only it
    // knows which text it is about to lay them on.
    async loadChapterTokens(locale, request) {
      const chapter = await get(
        `${resourcePath(locale)}/books/${request.book}/chapters/${request.chapter}`,
        InterlinearBibleChapterDto
      )
      if (
        chapter.resource.language !== locale ||
        chapter.book !== request.book ||
        chapter.chapter !== request.chapter
      ) {
        throw new ResourceAccessError('INTEGRITY_FAILURE')
      }
      return {
        tokensByVerse: Object.fromEntries(
          chapter.verses.map(verse => [verse.number, verse.tokens.map(toInterlinearToken)])
        ),
        textRevision: chapter.resource.textRevision,
        textSha256: chapter.resource.textSha256,
      }
    },
    loadBaseChapter: request =>
      baseChapterAdapter.loadChapter('BHG', request.book, request.chapter),
    async loadConcordanceCounts(locale, reference) {
      const { resource, counts } = await get(
        `${resourcePath(locale)}/identities/${encodeURIComponent(reference)}/counts`,
        InterlinearBibleCountsDto
      )
      if (resource.language !== locale) throw new ResourceAccessError('INTEGRITY_FAILURE')
      return counts.map(count => ({ Livre: count.book, versesCountByBook: count.verseCount }))
    },
    async loadConcordancePage(locale, reference, { book, limit, cursor } = {}) {
      const query = new URLSearchParams()
      if (book !== undefined) query.set('book', String(book))
      if (limit !== undefined) query.set('limit', String(limit))
      if (cursor !== undefined) query.set('cursor', cursor)
      const queryString = query.toString()
      const page = await get(
        `${resourcePath(locale)}/identities/${encodeURIComponent(reference)}/occurrences${queryString && `?${queryString}`}`,
        InterlinearBibleOccurrencesDto
      )
      if (page.resource.language !== locale) throw new ResourceAccessError('INTEGRITY_FAILURE')
      return {
        occurrences: page.verses.map(verse => ({
          Livre: verse.book,
          Chapitre: verse.chapter,
          Verset: verse.verse,
          Texte: verse.text,
          tokens: verse.tokens.map(toInterlinearToken),
        })),
        ...(page.nextCursor ? { nextCursor: page.nextCursor } : {}),
      }
    },
  }
}

export const createHybridInterlinearBibleResourceAdapter = ({
  offline,
  online,
  remotelyReadableLocales,
  isOnline,
}: {
  offline: InterlinearBibleResourceAdapter
  online: InterlinearBibleResourceAdapter
  remotelyReadableLocales: ReadonlySet<ResourceLanguage>
  isOnline: () => Promise<boolean>
}): InterlinearBibleResourceAdapter => {
  const availabilityTasks = new Map<ResourceLanguage, Promise<InterlinearSidecarAvailability>>()
  const isInvalid = (availability: InterlinearSidecarAvailability) =>
    availability.status === 'corrupt' || availability.status === 'incompatible'
  const invalidOfflineCopy = () =>
    new ResourceAccessError('INVALID_OFFLINE_COPY', [
      'acquire-offline-copy',
      'manage-offline-copies',
    ])

  /** The installed copy answers; failing it, the Resource API where it holds the language. */
  const read = async <Result>(
    locale: ResourceLanguage,
    load: (source: InterlinearBibleResourceAdapter) => Promise<Result>
  ): Promise<Result> => {
    const local = await offline.getAvailability(locale)
    if (local.status === 'available') {
      try {
        return await load(offline)
      } catch (error) {
        const mapped = mapLocalResourceError(error)
        if (!remotelyReadableLocales.has(locale) || !(await isOnline())) throw mapped
      }
    }
    if (local.status === 'base-incompatible') {
      throw invalidOfflineCopy()
    }
    if (!remotelyReadableLocales.has(locale)) {
      if (isInvalid(local)) throw invalidOfflineCopy()
      throw new ResourceAccessError('OFFLINE_COPY_REQUIRED', ['acquire-offline-copy'])
    }
    if (!(await isOnline())) {
      if (isInvalid(local)) throw invalidOfflineCopy()
      throw new ResourceAccessError('NETWORK_OFFLINE')
    }
    try {
      return await load(online)
    } catch (error) {
      if (isInvalid(local)) throw invalidOfflineCopy()
      throw error
    }
  }

  return {
    getAvailability(locale) {
      const currentTask = availabilityTasks.get(locale)
      if (currentTask) return currentTask

      const task = (async () => {
        const local = await offline.getAvailability(locale)
        if (local.status === 'available' || local.status === 'base-incompatible') return local
        if (!remotelyReadableLocales.has(locale) || !(await isOnline())) return local
        return online.getAvailability(locale)
      })().finally(() => {
        if (availabilityTasks.get(locale) === task) availabilityTasks.delete(locale)
      })
      availabilityTasks.set(locale, task)
      return task
    },
    loadChapterTokens: (locale, request) =>
      read(locale, source => source.loadChapterTokens(locale, request)),
    loadConcordanceCounts: (locale, reference) =>
      read(locale, source => source.loadConcordanceCounts(locale, reference)),
    loadConcordancePage: (locale, reference, options) =>
      read(locale, source => source.loadConcordancePage(locale, reference, options)),
    ...(online.loadBaseChapter
      ? { loadBaseChapter: request => online.loadBaseChapter!(request) }
      : {}),
  }
}

export const localInterlinearBibleResourceAccess: InterlinearBibleResourceAccess =
  localInterlinearBibleResourceAdapter
