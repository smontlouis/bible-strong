import { Verse } from '~common/types'
import {
  BibleLoadingError,
  BibleChapterResult,
  createBibleError,
  errorResult,
  getBibleRecoveryActions,
  successResult,
} from '~helpers/bibleErrors'
import type { BibleRecoveryAction } from '~helpers/bibleErrors'
import {
  getBibleVersionCoverage,
  getBibleVersionMetadata,
  getChapterVerses,
  getMultipleVerses,
  type BibleVersionCoverage,
} from '~helpers/biblesDb'
import {
  getBibleVersionCanonId,
  getBibleVersionVersificationId,
  getIfVersionNeedsDownload,
} from '~helpers/bibleVersions'
import { getBook, getBooksForCanon } from '~helpers/bibleBookCatalog'
import { isCanonicalBibleSchemaVersion } from '~helpers/canonicalBibleInstallation'
import {
  isStrongCapableBibleVersion,
  type StrongBibleVersionId,
  type StrongMode,
  usesCanonicalBibleExtras,
} from '~helpers/strongBiblePublications'
import {
  loadReverseInterlinearChapterSpans,
  loadStrongBibleChapterSpans,
} from '~helpers/strongBibleSidecar'
import {
  getInterlinearLocalePriority,
  isInterlinearModeEnabled,
  type InterlinearMode,
} from '~helpers/interlinearDisplayMode'
import type { InterlinearChapterTokens, InterlinearToken } from '~helpers/interlinearBibleSidecar'
import type { ResourceLanguage } from '~helpers/databaseTypes'
import { reconcileReverseInterlinearChapter } from '~helpers/reverseInterlinearBible'
import { resolveDisplayedStrongIdentities } from '~helpers/strongIdentities'
import { collectStrongSelectionMorphologies } from '~helpers/strongSelection'
import type { StrongBibleSpan } from '~helpers/canonicalStrongVerse'
import { buildTokenizedVerseLayout } from '~helpers/interlinearVerseLayout'
import {
  type BibleChapterAdapter,
  type BibleChapterUnavailableReason,
  loadVerseTextsFromChapterAdapter,
  BibleVerseTextSourceError,
} from './bibleChapterSource'
import {
  localStrongBibleResourceAccess,
  type StrongBibleChapterSpansPayload,
  type StrongBibleResourceAccess,
} from './strongBibleResourceAccess'
import {
  ResourceAccessError,
  resourceAccessErrorFromBibleChapterUnavailable,
} from './resourceAccessError'
import {
  localInterlinearBibleResourceAccess,
  resolveInterlinearBaseText,
  type InterlinearBibleResourceAccess,
  type InterlinearChapterTokensPayload,
} from './interlinearBibleResourceAccess'

export type { BibleChapterAdapter, BibleChapterSourceResult } from './bibleChapterSource'

const isCanonicalChapterForVersion = (version: string, book: number, chapter: number) => {
  const canonicalBook = getBook(book)
  return (
    Boolean(canonicalBook) &&
    chapter >= 1 &&
    chapter <= (canonicalBook?.Chapitres ?? 0) &&
    getBooksForCanon(getBibleVersionCanonId(version)).some(item => item.Numero === book)
  )
}

export type BibleChapterPresentationSource = 'canonical' | 'legacy-sidecars'

type BibleChapterIdentity = {
  presentation: BibleChapterPresentationSource
  textRevision?: string
  textSha256?: string
}

export type BibleChapterData = BibleChapterIdentity &
  (
    | { kind: 'plain'; verses: Verse[] }
    | { kind: 'strong'; verses: Verse[] }
    | { kind: 'interlinear'; verses: Verse[] }
    | {
        kind: 'reverse-interlinear'
        verses: Verse[]
      }
  )

export type BibleChapterRequest = {
  book: number
  chapter: number
  version: string
  strongMode?: StrongMode
  interlinearMode?: InterlinearMode
  interlinearLocale?: ResourceLanguage
  interlinearLocaleAutomatic?: boolean
}

export type BibleContentAccess = {
  loadChapter: (request: BibleChapterRequest) => Promise<BibleChapterResult<BibleChapterData>>
  loadChapters?: (
    requests: BibleChapterRequest[]
  ) => Promise<BibleChapterResult<BibleChapterData>[]>
  loadVerseTexts: (request: {
    version: string
    verseKeys: string[]
    shouldCancel?: () => boolean
  }) => Promise<Record<string, string>>
  loadCoverage: (version: string) => Promise<BibleVersionCoverage>
  getAvailability?: (version: string) => Promise<{
    status: 'available' | 'unavailable'
    recoveries?: BibleRecoveryAction[]
  }>
}

const loadLocalBibleCoverage = async (version: string): Promise<BibleVersionCoverage> => {
  const coverage = await getBibleVersionCoverage(version)
  const canonId = getBibleVersionCanonId(version)
  return {
    ...coverage,
    canon: { id: canonId, orderedBooks: getBooksForCanon(canonId).map(book => book.Numero) },
    versification: getBibleVersionVersificationId(version),
  }
}

type BibleContentAccessDependencies = {
  chapterAdapter: BibleChapterAdapter
  logError: (message: string, error: unknown) => void
  logWarning?: (message: string, details: unknown) => void
  loadStrongBibleChapterSpans?: (
    versionId: StrongBibleVersionId,
    book: number,
    chapter: number
  ) => Promise<
    | Record<number, import('~helpers/canonicalStrongVerse').StrongBibleSpan[]>
    | StrongBibleChapterSpansPayload
  >
  loadReverseInterlinearChapterSpans?: (
    versionId: StrongBibleVersionId,
    book: number,
    chapter: number
  ) => Promise<
    | Record<number, import('~helpers/canonicalStrongVerse').StrongBibleSpan[]>
    | StrongBibleChapterSpansPayload
  >
  /** A payload names the text its tokens were built for; they are laid on no other text. */
  loadInterlinearChapterTokens?: (
    versionId: 'BHG',
    locale: ResourceLanguage,
    book: number,
    chapter: number
  ) => Promise<InterlinearChapterTokens | InterlinearChapterTokensPayload>
  loadInterlinearBaseChapter?: InterlinearBibleResourceAccess['loadBaseChapter']
  /** The chapter as read online, for Strong spans built for another text than the reader holds. */
  loadStrongBaseChapter?: BibleChapterAdapter['loadChapter']
  getInterlinearAvailability?: InterlinearBibleResourceAccess['getAvailability']
}

export const localBibleChapterAdapter: BibleChapterAdapter = {
  async loadVerseTexts(version, verseKeys, shouldCancel) {
    try {
      const texts = await getMultipleVerses(version, verseKeys, shouldCancel)
      if (Object.keys(texts).length > 0) {
        const metadata = await getBibleVersionMetadata(version)
        return {
          status: 'available',
          texts,
          ...(metadata?.textRevision ? { textRevision: metadata.textRevision } : {}),
          ...(metadata?.textSha256 ? { textSha256: metadata.textSha256 } : {}),
        }
      }
      if (await getIfVersionNeedsDownload(version)) {
        return {
          status: 'unavailable',
          reason: 'publication-not-available',
          recoveries: ['acquire-offline-copy'],
        }
      }
      return { status: 'unavailable', reason: 'verses-not-available' }
    } catch (error) {
      if (error instanceof BibleLoadingError && error.type === 'BIBLE_NOT_FOUND') {
        return {
          status: 'unavailable',
          reason: 'publication-not-available',
          recoveries: ['acquire-offline-copy'],
        }
      }
      return {
        status: 'unavailable',
        reason: 'offline-copy-invalid',
        recoveries: ['manage-offline-copies', 'reset-offline-store'],
      }
    }
  },
  async loadChapter(version, book, chapter) {
    try {
      const verses = await getChapterVerses(version, book, chapter)
      if (verses.length > 0) {
        const metadata = await getBibleVersionMetadata(version)
        return {
          status: 'available',
          verses,
          presentation: isCanonicalBibleSchemaVersion(metadata?.schemaVersion)
            ? 'canonical'
            : 'legacy-sidecars',
          ...(metadata?.textRevision ? { textRevision: metadata.textRevision } : {}),
          ...(metadata?.textSha256 ? { textSha256: metadata.textSha256 } : {}),
        }
      }

      try {
        if (await getIfVersionNeedsDownload(version)) {
          return {
            status: 'unavailable',
            reason: 'publication-not-available',
            recoveries: ['acquire-offline-copy'],
          }
        }
      } catch {
        // An inconclusive availability check still means the requested chapter is unavailable.
      }
      return isCanonicalChapterForVersion(version, book, chapter)
        ? {
            status: 'unavailable',
            reason: 'offline-copy-invalid',
            recoveries: ['manage-offline-copies', 'reset-offline-store'],
          }
        : { status: 'unavailable', reason: 'chapter-not-available' }
    } catch (error) {
      if (error instanceof BibleLoadingError) {
        if (error.type === 'BIBLE_NOT_FOUND') {
          return {
            status: 'unavailable',
            reason: 'publication-not-available',
            recoveries: ['acquire-offline-copy'],
          }
        }
        if (error.type === 'CHAPTER_NOT_FOUND') {
          return { status: 'unavailable', reason: 'chapter-not-available' }
        }
        if (error.type === 'OFFLINE_COPY_INVALID') {
          return {
            status: 'unavailable',
            reason: 'offline-copy-invalid',
            recoveries: ['manage-offline-copies', 'reset-offline-store'],
          }
        }
      }

      const storageMessage = error instanceof Error ? error.toString() : String(error)
      if (storageMessage.includes('no such table') || storageMessage.includes('corrupted')) {
        return {
          status: 'unavailable',
          reason: 'offline-copy-invalid',
          recoveries: ['manage-offline-copies', 'reset-offline-store'],
        }
      }
      throw error
    }
  },
  async loadCoverage(version) {
    try {
      const [coverage, metadata] = await Promise.all([
        loadLocalBibleCoverage(version),
        getBibleVersionMetadata(version),
      ])
      return {
        status: 'available',
        coverage,
        ...(metadata?.textRevision ? { textRevision: metadata.textRevision } : {}),
        ...(metadata?.textSha256 ? { textSha256: metadata.textSha256 } : {}),
      }
    } catch {
      return { status: 'unavailable', reason: 'offline-copy-invalid' }
    }
  },
}

const unavailableReasonToErrorType = (
  reason: BibleChapterUnavailableReason
): import('~helpers/bibleErrors').BibleErrorType => {
  switch (reason) {
    case 'publication-not-available':
      return 'BIBLE_NOT_FOUND'
    case 'chapter-not-available':
    case 'verses-not-available':
      return 'CHAPTER_NOT_FOUND'
    case 'offline-copy-invalid':
      return 'OFFLINE_COPY_INVALID'
    case 'resource-unsupported':
      return 'RESOURCE_UNSUPPORTED'
    case 'network-offline':
      return 'RESOURCE_OFFLINE'
    case 'temporary-unavailable':
      return 'RESOURCE_TEMPORARY_UNAVAILABLE'
    case 'integrity-failure':
      return 'RESOURCE_INTEGRITY_ERROR'
  }
}

const resourceAccessErrorToBibleErrorType = (
  code: ResourceAccessError['code']
): import('~helpers/bibleErrors').BibleErrorType => {
  switch (code) {
    case 'OFFLINE_COPY_REQUIRED':
      return 'BIBLE_NOT_FOUND'
    case 'INVALID_OFFLINE_COPY':
      return 'OFFLINE_COPY_INVALID'
    case 'NETWORK_OFFLINE':
      return 'RESOURCE_OFFLINE'
    case 'RESOURCE_UNSUPPORTED':
      return 'RESOURCE_UNSUPPORTED'
    case 'INTEGRITY_FAILURE':
      return 'RESOURCE_INTEGRITY_ERROR'
    case 'TEMPORARY_UNAVAILABLE':
      return 'RESOURCE_TEMPORARY_UNAVAILABLE'
    case 'NOT_FOUND':
      return 'CHAPTER_NOT_FOUND'
    case 'UNKNOWN':
      return 'UNKNOWN_ERROR'
  }
}

const defaultDependencies: BibleContentAccessDependencies = {
  chapterAdapter: localBibleChapterAdapter,
  logError: (message, error) => console.log(message, error),
  logWarning: (message, details) => console.warn(message, details),
  loadStrongBibleChapterSpans,
  loadReverseInterlinearChapterSpans,
  loadInterlinearChapterTokens: (_versionId, locale, book, chapter) =>
    localInterlinearBibleResourceAccess.loadChapterTokens(locale, { book, chapter }),
  getInterlinearAvailability: localInterlinearBibleResourceAccess.getAvailability,
}

/** A payload names the text of its tokens; a bare token map, from an injected loader, does not. */
const readInterlinearTokens = (
  result: InterlinearChapterTokens | InterlinearChapterTokensPayload
): { tokensByVerse: InterlinearChapterTokens; payload?: InterlinearChapterTokensPayload } =>
  'tokensByVerse' in result
    ? {
        tokensByVerse: (result as InterlinearChapterTokensPayload).tokensByVerse,
        payload: result as InterlinearChapterTokensPayload,
      }
    : { tokensByVerse: result as InterlinearChapterTokens }

const warnAboutRecoverableIntegrity = (
  dependencies: BibleContentAccessDependencies,
  issue: string,
  details: unknown
) => {
  if (typeof __DEV__ !== 'undefined' && !__DEV__) return
  dependencies.logWarning?.(`[BibleContentAccess] Recoverable integrity warning: ${issue}`, details)
}

type StrongTextIdentity = { textRevision?: string; textSha256?: string }

const isStrongTextMismatch = (text: StrongTextIdentity, strong: StrongTextIdentity): boolean =>
  (strong.textRevision !== undefined && text.textRevision !== strong.textRevision) ||
  (strong.textSha256 !== undefined && text.textSha256 !== strong.textSha256)

/**
 * Chooses the text Strong spans are laid on: the one the reader holds when they were built for it,
 * otherwise the same chapter read online. An Offline copy older than the index cuts its verses
 * elsewhere, and a word then opens the Strong of another one (ADR-0079). Without the matching
 * text, the spans stay on the text held (ADR-0029).
 */
const resolveStrongBaseText = async ({
  held,
  strong,
  request,
  dependencies,
  warning,
}: {
  held: BibleChapterIdentity & { verses: Verse[] }
  strong: Record<number, StrongBibleSpan[]> | StrongBibleChapterSpansPayload
  request: BibleChapterRequest
  dependencies: BibleContentAccessDependencies
  warning: string
}): Promise<BibleChapterIdentity & { verses: Verse[] }> => {
  if (!('spansByVerse' in strong)) return held
  const spansText = strong as StrongBibleChapterSpansPayload
  if (!isStrongTextMismatch(held, spansText)) return held
  warnAboutRecoverableIntegrity(dependencies, warning, {
    version: request.version,
    book: request.book,
    chapter: request.chapter,
    bibleTextRevision: held.textRevision,
    strongTextRevision: spansText.textRevision,
    bibleTextSha256: held.textSha256,
    strongTextSha256: spansText.textSha256,
  })
  const base = await dependencies
    .loadStrongBaseChapter?.(request.version, request.book, request.chapter)
    .catch(() => undefined)
  if (base?.status !== 'available' || isStrongTextMismatch(base, spansText)) return held
  return {
    verses: base.verses,
    presentation: base.presentation ?? held.presentation,
    ...(base.textRevision ? { textRevision: base.textRevision } : {}),
    ...(base.textSha256 ? { textSha256: base.textSha256 } : {}),
  }
}

const filterValidStrongSpans = (
  spansByVerse: Record<number, StrongBibleSpan[]>,
  verses: Verse[]
): { spansByVerse: Record<number, StrongBibleSpan[]>; invalidSpanCount: number } => {
  const textByVerse = new Map(verses.map(verse => [Number(verse.Verset), verse.Texte] as const))
  let invalidSpanCount = 0
  return {
    spansByVerse: Object.fromEntries(
      Object.entries(spansByVerse).map(([verse, spans]) => {
        const text = textByVerse.get(Number(verse))
        return [
          verse,
          spans.filter(span => {
            const endOffset = span.startOffset + span.length
            const valid =
              text !== undefined &&
              span.startOffset >= 0 &&
              span.length >= 0 &&
              endOffset <= text.length
            if (!valid) invalidSpanCount += 1
            return valid
          }),
        ]
      })
    ),
    invalidSpanCount,
  }
}

const resolveRequestedInterlinearLocale = async (
  request: BibleChapterRequest,
  dependencies: BibleContentAccessDependencies
): Promise<ResourceLanguage> => {
  const preferredLocale = request.interlinearLocale ?? 'fr'
  if (!request.interlinearLocaleAutomatic || !dependencies.getInterlinearAvailability) {
    return preferredLocale
  }
  for (const locale of getInterlinearLocalePriority(preferredLocale)) {
    const availability = await dependencies.getInterlinearAvailability(locale)
    if (availability.status === 'available') return locale
    if (availability.status !== 'missing') return preferredLocale
  }
  return preferredLocale
}

/**
 * The BHG tokens a chapter's Strong spans name. A span names its tokens by id, not by verse:
 * where a Bible numbers its verses or chapters otherwise than BHG, they stand in another verse
 * of the chapter or in the chapter next to it, never further. The whole chapter is read, then
 * its two neighbours only while some ids are still missing.
 */
const loadAlignedTokens = async <Token extends { id?: number }>({
  required,
  tokenIds,
  chapter,
  loadChapter,
}: {
  required: boolean
  tokenIds: number[]
  chapter: number
  loadChapter: (chapter: number) => Promise<Token[]>
}): Promise<{ chapterTokens: Token[]; neighbourTokens: Token[] }> => {
  let chapterTokens: Token[] = []
  try {
    chapterTokens = await loadChapter(chapter)
  } catch (error) {
    // A chapter BHG does not number (Joel 4 of the French Bibles) still has its words next door.
    const isMissingChapter = error instanceof ResourceAccessError && error.code === 'NOT_FOUND'
    if (!isMissingChapter) {
      if (required) throw error
      return { chapterTokens, neighbourTokens: [] }
    }
  }
  const chapterTokenIds = new Set(chapterTokens.map(token => token.id))
  if (tokenIds.every(id => chapterTokenIds.has(id))) return { chapterTokens, neighbourTokens: [] }
  // Neighbours only complete the chapter: one that is missing or fails to load is passed over.
  const neighbours = await Promise.allSettled(
    [chapter - 1, chapter + 1].filter(neighbour => neighbour >= 1).map(loadChapter)
  )
  return {
    chapterTokens,
    neighbourTokens: neighbours.flatMap(neighbour =>
      neighbour.status === 'fulfilled' ? neighbour.value : []
    ),
  }
}

const indexTokensById = <Token extends { id?: number }>(tokens: Token[]): Map<number, Token> => {
  const tokensById = new Map<number, Token>()
  for (const token of tokens) {
    if (token.id != null && !tokensById.has(token.id)) tokensById.set(token.id, token)
  }
  return tokensById
}

const loadRegularBibleChapter = async (
  request: BibleChapterRequest,
  dependencies: BibleContentAccessDependencies
): Promise<BibleChapterResult<BibleChapterData>> => {
  if (
    request.version === 'BHG' &&
    isInterlinearModeEnabled(request.interlinearMode) &&
    !dependencies.loadInterlinearChapterTokens
  ) {
    throw new ResourceAccessError('RESOURCE_UNSUPPORTED')
  }
  if (
    request.strongMode === 'reverse-interlinear' &&
    (!isStrongCapableBibleVersion(request.version) ||
      !dependencies.loadReverseInterlinearChapterSpans ||
      !dependencies.loadInterlinearChapterTokens)
  ) {
    throw new ResourceAccessError('RESOURCE_UNSUPPORTED')
  }
  if (
    request.strongMode === 'visible' &&
    (!isStrongCapableBibleVersion(request.version) || !dependencies.loadStrongBibleChapterSpans)
  ) {
    throw new ResourceAccessError('RESOURCE_UNSUPPORTED')
  }
  if (
    request.strongMode === 'transliteration' &&
    (!isStrongCapableBibleVersion(request.version) ||
      !dependencies.loadStrongBibleChapterSpans ||
      !dependencies.loadInterlinearChapterTokens)
  ) {
    throw new ResourceAccessError('RESOURCE_UNSUPPORTED')
  }
  const chapter = await dependencies.chapterAdapter.loadChapter(
    request.version,
    request.book,
    request.chapter
  )
  if (chapter.status === 'unavailable') {
    if (chapter.diagnostics) {
      throw resourceAccessErrorFromBibleChapterUnavailable(
        chapter.reason,
        chapter.recoveries,
        chapter.diagnostics
      )
    }
    return errorResult(
      createBibleError(
        unavailableReasonToErrorType(chapter.reason),
        request.version,
        request.book,
        request.chapter,
        chapter.recoveries ?? getBibleRecoveryActions(unavailableReasonToErrorType(chapter.reason))
      )
    )
  }
  const { verses } = chapter
  const presentation =
    chapter.presentation ??
    (usesCanonicalBibleExtras(request.version) ? 'canonical' : 'legacy-sidecars')
  const chapterIdentity: BibleChapterIdentity = {
    presentation,
    ...(chapter.textRevision ? { textRevision: chapter.textRevision } : {}),
    ...(chapter.textSha256 ? { textSha256: chapter.textSha256 } : {}),
  }

  if (
    request.version === 'BHG' &&
    isInterlinearModeEnabled(request.interlinearMode) &&
    dependencies.loadInterlinearChapterTokens
  ) {
    const locale = await resolveRequestedInterlinearLocale(request, dependencies)
    const { tokensByVerse: unvalidatedTokensByVerse, payload: tokensPayload } =
      readInterlinearTokens(
        await dependencies.loadInterlinearChapterTokens(
          'BHG',
          locale,
          request.book,
          request.chapter
        )
      )
    // The tokens decide the text: the one held when they were built for it, else the one online.
    const base = tokensPayload
      ? await resolveInterlinearBaseText({
          held: { verses, ...chapterIdentity },
          tokens: tokensPayload,
          request,
          locale,
          loadBaseChapter: dependencies.loadInterlinearBaseChapter,
        })
      : { verses, ...chapterIdentity }
    const interlinearVerses = base.verses
    let invalidTokenCount = 0
    const verseTextByNumber = new Map(
      interlinearVerses.map(verse => [Number(verse.Verset), verse.Texte] as const)
    )
    for (const [verse, tokens] of Object.entries(unvalidatedTokensByVerse)) {
      if (!verseTextByNumber.has(Number(verse))) invalidTokenCount += tokens.length
    }
    const tokensByVerse = Object.fromEntries(
      interlinearVerses.map(verse => {
        const text = verse.Texte
        const tokens = unvalidatedTokensByVerse[Number(verse.Verset)] ?? []
        const validTokens = buildTokenizedVerseLayout(text, tokens).pieces.map(piece => piece.token)
        invalidTokenCount += tokens.length - validTokens.length
        return [Number(verse.Verset), validTokens]
      })
    )
    if (invalidTokenCount > 0) {
      warnAboutRecoverableIntegrity(dependencies, 'invalid-interlinear-token-offsets', {
        version: request.version,
        book: request.book,
        chapter: request.chapter,
        tokenCount: invalidTokenCount,
      })
    }
    const versesWithoutTokens = interlinearVerses
      .filter(verse => !tokensByVerse[Number(verse.Verset)]?.length)
      .map(verse => Number(verse.Verset))
    if (versesWithoutTokens.length > 0) {
      warnAboutRecoverableIntegrity(dependencies, 'interlinear-verses-without-tokens', {
        version: request.version,
        book: request.book,
        chapter: request.chapter,
        verses: versesWithoutTokens,
      })
    }
    return successResult({
      kind: 'interlinear',
      presentation: base.presentation ?? presentation,
      ...(base.textRevision ? { textRevision: base.textRevision } : {}),
      ...(base.textSha256 ? { textSha256: base.textSha256 } : {}),
      verses: interlinearVerses.map(verse => ({
        ...verse,
        InterlinearTokens: tokensByVerse[Number(verse.Verset)] ?? [],
      })),
    })
  }

  if (
    request.strongMode === 'reverse-interlinear' &&
    isStrongCapableBibleVersion(request.version) &&
    dependencies.loadReverseInterlinearChapterSpans &&
    dependencies.loadInterlinearChapterTokens
  ) {
    const loadInterlinearChapterTokens = dependencies.loadInterlinearChapterTokens
    const [strongChapter, locale] = await Promise.all([
      dependencies.loadReverseInterlinearChapterSpans(
        request.version as StrongBibleVersionId,
        request.book,
        request.chapter
      ),
      resolveRequestedInterlinearLocale(request, dependencies),
    ])
    const unvalidatedTargetSpansByVerse =
      'spansByVerse' in strongChapter ? strongChapter.spansByVerse : strongChapter
    const { verses: targetVerses, ...targetIdentity } = await resolveStrongBaseText({
      held: { verses, ...chapterIdentity },
      strong: strongChapter,
      request,
      dependencies,
      warning: 'reverse-interlinear-text-revision-mismatch',
    })
    const targetSpanValidation = filterValidStrongSpans(unvalidatedTargetSpansByVerse, targetVerses)
    const targetSpansByVerse = targetSpanValidation.spansByVerse
    if (targetSpanValidation.invalidSpanCount > 0) {
      warnAboutRecoverableIntegrity(dependencies, 'invalid-reverse-interlinear-target-spans', {
        version: request.version,
        book: request.book,
        chapter: request.chapter,
        spanCount: targetSpanValidation.invalidSpanCount,
      })
    }
    let invalidSourceTokenCount = 0
    // The original words of one BHG chapter, each cut out of the text its tokens were built for.
    const loadSourceChapter = async (sourceChapter: number) => {
      const [originalVerses, tokensResult] = await Promise.all([
        dependencies.chapterAdapter.loadChapter('BHG', request.book, sourceChapter),
        loadInterlinearChapterTokens('BHG', locale, request.book, sourceChapter),
      ])
      if (originalVerses.status === 'unavailable') {
        throw resourceAccessErrorFromBibleChapterUnavailable(
          originalVerses.reason,
          originalVerses.recoveries,
          originalVerses.diagnostics
        )
      }
      const { tokensByVerse, payload } = readInterlinearTokens(tokensResult)
      // Original words are cut out of the text their tokens were built for, never another one.
      const originalText = payload
        ? await resolveInterlinearBaseText({
            held: originalVerses,
            tokens: payload,
            request: { book: request.book, chapter: sourceChapter },
            locale,
            loadBaseChapter: dependencies.loadInterlinearBaseChapter,
          })
        : originalVerses
      const originalTextByVerse = new Map(
        originalText.verses.map(verse => [Number(verse.Verset), verse.Texte] as const)
      )
      let invalidTokenCount = 0
      const tokens = Object.entries(tokensByVerse).flatMap(([verse, verseTokens]) => {
        const verseText = originalTextByVerse.get(Number(verse))
        if (verseText === undefined) {
          invalidTokenCount += verseTokens.length
          return []
        }
        const layout = buildTokenizedVerseLayout(verseText, verseTokens)
        invalidTokenCount += verseTokens.length - layout.pieces.length
        return layout.pieces.map(piece => ({
          ...piece.token,
          chapter: sourceChapter,
          verse: Number(verse),
          surface: piece.surface,
        }))
      })
      // Counted once the chapter is whole, so a neighbour passed over adds nothing.
      invalidSourceTokenCount += invalidTokenCount
      return tokens
    }
    const namedTokenIds = Object.values(targetSpansByVerse).flatMap(spans =>
      spans.flatMap(span => span.stepTokenIds ?? [])
    )
    const { chapterTokens, neighbourTokens } = await loadAlignedTokens({
      // The original words are the mode itself: a load failure is the chapter's failure.
      required: true,
      tokenIds: namedTokenIds,
      chapter: request.chapter,
      loadChapter: loadSourceChapter,
    })
    // A neighbour lends only the words a span names, never candidates for an inferred link.
    const chapterTokenIds = new Set(chapterTokens.map(token => token.id))
    const namedTokenIdSet = new Set(namedTokenIds)
    const sourceTokens = [
      ...chapterTokens,
      ...neighbourTokens.filter(
        token => token.id != null && namedTokenIdSet.has(token.id) && !chapterTokenIds.has(token.id)
      ),
    ]
    if (invalidSourceTokenCount > 0) {
      warnAboutRecoverableIntegrity(dependencies, 'invalid-interlinear-source-token-offsets', {
        version: request.version,
        book: request.book,
        chapter: request.chapter,
        tokenCount: invalidSourceTokenCount,
      })
    }
    const reconciliation = reconcileReverseInterlinearChapter({
      targetSpansByVerse,
      sourceTokens,
    })
    const { diagnostics } = reconciliation
    if (
      diagnostics.inferredAssociationCount > 0 ||
      diagnostics.missingExplicitTokenIds.length > 0 ||
      diagnostics.duplicateExplicitTokenIds.length > 0 ||
      diagnostics.incompatibleExplicitAssociations.length > 0 ||
      diagnostics.unresolvedStrongReferences.length > 0
    ) {
      warnAboutRecoverableIntegrity(dependencies, 'reverse-interlinear-reconciliation', {
        version: request.version,
        book: request.book,
        chapter: request.chapter,
        ...diagnostics,
      })
    }

    return successResult({
      kind: 'reverse-interlinear',
      ...targetIdentity,
      verses: targetVerses.map(verse => ({
        ...verse,
        ReverseInterlinearSpans: reconciliation.spansByVerse[Number(verse.Verset)] ?? [],
      })),
    })
  }

  if (request.strongMode !== 'visible' && request.strongMode !== 'transliteration') {
    return successResult({ kind: 'plain', verses, ...chapterIdentity })
  }
  const showsTransliteration = request.strongMode === 'transliteration'

  const strongChapter = await dependencies.loadStrongBibleChapterSpans!(
    request.version as StrongBibleVersionId,
    request.book,
    request.chapter
  )
  const unvalidatedSpansByVerse =
    'spansByVerse' in strongChapter ? strongChapter.spansByVerse : strongChapter
  const { verses: strongVerses, ...strongIdentity } = await resolveStrongBaseText({
    held: { verses, ...chapterIdentity },
    strong: strongChapter,
    request,
    dependencies,
    warning: 'strong-text-revision-mismatch',
  })
  const spanValidation = filterValidStrongSpans(unvalidatedSpansByVerse, strongVerses)
  const spansByVerse = spanValidation.spansByVerse
  if (spanValidation.invalidSpanCount > 0) {
    warnAboutRecoverableIntegrity(dependencies, 'invalid-strong-target-spans', {
      version: request.version,
      book: request.book,
      chapter: request.chapter,
      spanCount: spanValidation.invalidSpanCount,
    })
  }
  const loadInterlinearChapterTokens = dependencies.loadInterlinearChapterTokens
  const alignedTokensLocale = showsTransliteration
    ? await resolveRequestedInterlinearLocale(request, dependencies)
    : (request.interlinearLocale ?? 'fr')
  const alignedTokens =
    showsTransliteration || loadInterlinearChapterTokens
      ? await loadAlignedTokens({
          // The transliterations are the mode itself: a load failure is the chapter's failure.
          // Otherwise tokens bring morphology only, an optional enrichment whose locale is never
          // replaced after a load failure.
          required: showsTransliteration,
          tokenIds: Object.values(spansByVerse).flatMap(spans =>
            spans.flatMap(span => span.stepTokenIds ?? [])
          ),
          chapter: request.chapter,
          loadChapter: async chapter =>
            Object.values(
              readInterlinearTokens(
                await loadInterlinearChapterTokens!(
                  'BHG',
                  alignedTokensLocale,
                  request.book,
                  chapter
                )
              ).tokensByVerse
            ).flat(),
        })
      : { chapterTokens: [], neighbourTokens: [] }
  const alignedTokensById = indexTokensById<InterlinearToken>([
    ...alignedTokens.chapterTokens,
    ...alignedTokens.neighbourTokens,
  ])
  return successResult({
    kind: 'strong',
    ...strongIdentity,
    verses: strongVerses.map(verse => {
      const verseNumber = Number(verse.Verset)
      return {
        ...verse,
        StrongSpans: (spansByVerse[verseNumber] ?? []).map(span => {
          const alignedSegments = (span.stepTokenIds ?? []).flatMap(
            tokenId => alignedTokensById.get(tokenId)?.segments ?? []
          )
          const identities = resolveDisplayedStrongIdentities(
            span.identities,
            alignedSegments.flatMap(segment => segment.identities)
          )
          const morphologies = collectStrongSelectionMorphologies(identities, alignedSegments)
          // The original words as they stand in the verse, each one whole: the segments of a
          // word (prefixes, root) are joined, the words apart. A span without one keeps its code.
          const transliteration = showsTransliteration
            ? [
                ...new Set(
                  (span.stepTokenIds ?? [])
                    .map(tokenId =>
                      (alignedTokensById.get(tokenId)?.segments ?? [])
                        .map(segment => segment.transliteration)
                        .join('')
                    )
                    .filter(Boolean)
                ),
              ].join(' · ')
            : ''
          return {
            ...span,
            identities,
            ...(morphologies.length ? { morphologies } : {}),
            ...(transliteration ? { transliteration } : {}),
          }
        }),
      }
    }),
  })
}

export const loadBibleContentChapter = async (
  request: BibleChapterRequest,
  dependencies: BibleContentAccessDependencies = defaultDependencies
): Promise<BibleChapterResult<BibleChapterData>> => {
  try {
    return await loadRegularBibleChapter(request, dependencies)
  } catch (error) {
    dependencies.logError('[BibleContentAccess] Error loading chapter:', error)

    if (error instanceof BibleLoadingError) {
      return errorResult(createBibleError(error.type, error.version, request.book, request.chapter))
    }

    if (error instanceof ResourceAccessError) {
      const type = resourceAccessErrorToBibleErrorType(error.code)
      return errorResult(
        createBibleError(
          type,
          request.version,
          request.book,
          request.chapter,
          getBibleRecoveryActions(type)
        )
      )
    }

    return errorResult(
      createBibleError('UNKNOWN_ERROR', request.version, request.book, request.chapter)
    )
  }
}

export const localBibleContentAccess: BibleContentAccess = {
  loadChapter: loadBibleContentChapter,
  loadVerseTexts: ({ version, verseKeys, shouldCancel }) =>
    getMultipleVerses(version, verseKeys, shouldCancel),
  loadCoverage: loadLocalBibleCoverage,
  getAvailability: async version =>
    (await getIfVersionNeedsDownload(version))
      ? { status: 'unavailable', recoveries: ['acquire-offline-copy'] }
      : { status: 'available' },
}

export const createBibleContentAccess = (
  chapterAdapter: BibleChapterAdapter,
  strongBibleAccess: {
    loadChapterSpans: NonNullable<StrongBibleResourceAccess['loadChapterSpans']>
  } = localStrongBibleResourceAccess,
  interlinearBibleAccess: Pick<
    InterlinearBibleResourceAccess,
    'getAvailability' | 'loadChapterTokens' | 'loadBaseChapter'
  > = localInterlinearBibleResourceAccess,
  /** The source of the texts published online, whatever the reader holds. */
  onlineChapterAdapter?: Pick<BibleChapterAdapter, 'loadChapter'>
): BibleContentAccess => {
  const loadConfiguredStrongBibleChapterSpans = async (
    versionId: StrongBibleVersionId,
    book: number,
    chapter: number
  ) => {
    const result = await strongBibleAccess.loadChapterSpans({
      currentVersionId: versionId,
      defaultVersionId: versionId,
      fallbackVersionIds: [],
      book,
      chapter,
    })
    if (result.status !== 'available') {
      throw new ResourceAccessError('OFFLINE_COPY_REQUIRED', ['acquire-offline-copy'])
    }
    return result
  }

  const contentDependencies: BibleContentAccessDependencies = {
    ...defaultDependencies,
    chapterAdapter,
    loadStrongBibleChapterSpans: async (versionId, book, chapter) => {
      const result = await loadConfiguredStrongBibleChapterSpans(versionId, book, chapter)
      return {
        spansByVerse: result.spansByVerse,
        ...(result.textRevision ? { textRevision: result.textRevision } : {}),
        ...(result.textSha256 ? { textSha256: result.textSha256 } : {}),
      }
    },
    loadReverseInterlinearChapterSpans: loadConfiguredStrongBibleChapterSpans,
    loadInterlinearChapterTokens: (_versionId, locale, book, chapter) =>
      interlinearBibleAccess.loadChapterTokens(locale, { book, chapter }),
    loadInterlinearBaseChapter: interlinearBibleAccess.loadBaseChapter,
    ...(onlineChapterAdapter
      ? {
          loadStrongBaseChapter: (version, book, chapter) =>
            onlineChapterAdapter.loadChapter(version, book, chapter),
        }
      : {}),
    getInterlinearAvailability: interlinearBibleAccess.getAvailability,
  }
  const loadChapter = (request: BibleChapterRequest) =>
    loadBibleContentChapter(request, contentDependencies)

  return {
    ...localBibleContentAccess,
    loadChapter,
    loadChapters: async requests => {
      const canBatch =
        Boolean(chapterAdapter.loadChapters) &&
        requests.length > 1 &&
        requests.every(
          request =>
            request.book === requests[0]?.book &&
            request.chapter === requests[0]?.chapter &&
            request.strongMode !== 'visible' &&
            request.strongMode !== 'transliteration' &&
            request.strongMode !== 'reverse-interlinear' &&
            !isInterlinearModeEnabled(request.interlinearMode)
        )
      if (!canBatch || !chapterAdapter.loadChapters) {
        return Promise.all(requests.map(loadChapter))
      }
      const sources = await chapterAdapter.loadChapters(
        requests.map(request => request.version),
        requests[0]!.book,
        requests[0]!.chapter
      )
      return Promise.all(
        requests.map((request, index) =>
          loadBibleContentChapter(request, {
            ...contentDependencies,
            chapterAdapter: {
              ...chapterAdapter,
              loadChapter: async () => sources[index]!,
            },
          })
        )
      )
    },
    loadVerseTexts: async ({ version, verseKeys, shouldCancel }) => {
      try {
        return await loadVerseTextsFromChapterAdapter(
          chapterAdapter,
          version,
          verseKeys,
          shouldCancel
        )
      } catch (error) {
        if (error instanceof BibleVerseTextSourceError) {
          if (error.diagnostics) {
            throw resourceAccessErrorFromBibleChapterUnavailable(
              error.reason,
              error.recoveries,
              error.diagnostics
            )
          }
          throw new BibleLoadingError(unavailableReasonToErrorType(error.reason), version)
        }
        throw error
      }
    },
    loadCoverage: async version => {
      const result = await chapterAdapter.loadCoverage(version)
      if (result.status === 'available') return result.coverage
      if (result.diagnostics) {
        throw resourceAccessErrorFromBibleChapterUnavailable(
          result.reason,
          undefined,
          result.diagnostics
        )
      }
      throw new BibleLoadingError(unavailableReasonToErrorType(result.reason), version)
    },
  }
}
