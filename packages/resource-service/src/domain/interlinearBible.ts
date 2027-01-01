import { Context, Data, Effect } from 'effect'

import {
  InterlinearBibleBookCountDto,
  InterlinearBibleChapterDto,
  InterlinearBibleCountsDto,
  InterlinearBibleCoverageDto,
  InterlinearBibleOccurrencesDto,
  InterlinearBibleRevisionDto,
  InterlinearChapterVerseDto,
  InterlinearIdentityDto,
  InterlinearOccurrenceVerseDto,
  InterlinearSegmentDto,
  InterlinearTokenDto,
} from '@bible-strong/resource-domain/contracts/interlinearBibleContract'
import type { ResourceLanguage } from '@bible-strong/resource-domain/interlinear-bible'
import type { InterlinearToken } from '@bible-strong/resource-domain/interlinear-bible'

export type InterlinearBibleIdentity = {
  versionId: 'BHG'
  language: ResourceLanguage
}

export type InterlinearBibleLocation = InterlinearBibleIdentity & {
  book: number
  chapter: number
}

export type InterlinearBibleReferenceLookup = InterlinearBibleIdentity & { reference: string }

export type InterlinearBibleOccurrencesLookup = InterlinearBibleReferenceLookup & {
  /** Absent: every book. */
  book?: number
  limit?: number
  cursor?: string
}

export type InterlinearBibleResourceRevision = InterlinearBibleIdentity & {
  datasetId: 'STEP'
  revision: string
  textRevision: string
  textSha256: string
}

export type ActiveInterlinearBibleCoverage = InterlinearBibleResourceRevision & {
  books: readonly number[]
  chaptersByBook: Record<string, readonly number[]>
  verseCountByBookChapter: Record<string, number>
}

export type ActiveInterlinearBibleChapter = InterlinearBibleResourceRevision & {
  book: number
  chapter: number
  verses: readonly { number: number; tokens: readonly InterlinearToken[] }[]
}

export type ActiveInterlinearBibleCounts = InterlinearBibleResourceRevision & {
  counts: readonly { book: number; verseCount: number }[]
}

export type ActiveInterlinearBibleOccurrences = InterlinearBibleResourceRevision & {
  verses: readonly {
    book: number
    chapter: number
    verse: number
    text: string
    tokens: readonly InterlinearToken[]
  }[]
  nextCursor?: string
}

export class UnsupportedInterlinearBible extends Data.TaggedError('UnsupportedInterlinearBible')<{
  readonly versionId: string
  readonly language: string
}> {}
export class ActiveInterlinearBiblePublicationUnavailable extends Data.TaggedError(
  'ActiveInterlinearBiblePublicationUnavailable'
)<InterlinearBibleIdentity> {}
export class InterlinearBibleChapterNotFound extends Data.TaggedError(
  'InterlinearBibleChapterNotFound'
)<InterlinearBibleLocation> {}
export class InterlinearBibleRepositoryFailure extends Data.TaggedError(
  'InterlinearBibleRepositoryFailure'
)<{ readonly cause: unknown }> {}

export type InterlinearBibleRepositoryError =
  | ActiveInterlinearBiblePublicationUnavailable
  | InterlinearBibleChapterNotFound
  | InterlinearBibleRepositoryFailure

export type InterlinearBibleRepositoryService = {
  findActiveCoverage: (
    input: InterlinearBibleIdentity
  ) => Effect.Effect<ActiveInterlinearBibleCoverage, InterlinearBibleRepositoryError>
  findActiveChapter: (
    input: InterlinearBibleLocation
  ) => Effect.Effect<ActiveInterlinearBibleChapter, InterlinearBibleRepositoryError>
  /** In how many verses of each book a word is read, whichever kind of Strong names it. */
  findCountsByBook: (
    input: InterlinearBibleReferenceLookup
  ) => Effect.Effect<ActiveInterlinearBibleCounts, InterlinearBibleRepositoryError>
  /** The verses a word is read in, with their text and the tokens that carry it. */
  findOccurrences: (
    input: InterlinearBibleOccurrencesLookup
  ) => Effect.Effect<ActiveInterlinearBibleOccurrences, InterlinearBibleRepositoryError>
}

export class InterlinearBibleRepository extends Context.Tag('InterlinearBibleRepository')<
  InterlinearBibleRepository,
  InterlinearBibleRepositoryService
>() {}

const assertSupported = (input: { versionId: string; language: string }) =>
  input.versionId === 'BHG' && (input.language === 'fr' || input.language === 'en')
    ? Effect.void
    : Effect.fail(new UnsupportedInterlinearBible(input))

const revisionDto = (resource: InterlinearBibleResourceRevision) =>
  new InterlinearBibleRevisionDto({
    kind: 'interlinear-index',
    versionId: resource.versionId,
    datasetId: resource.datasetId,
    language: resource.language,
    revision: resource.revision,
    textRevision: resource.textRevision,
    textSha256: resource.textSha256,
  })

const tokenDto = (token: InterlinearToken) =>
  new InterlinearTokenDto({
    id: token.id!,
    ordinal: token.ordinal,
    startOffset: token.startOffset,
    length: token.length,
    segments: token.segments.map(
      segment =>
        new InterlinearSegmentDto({
          ...segment,
          identities: segment.identities.map(identity => new InterlinearIdentityDto(identity)),
        })
    ),
  })

export const readInterlinearBibleCoverage = (input: InterlinearBibleIdentity) =>
  Effect.gen(function* () {
    yield* assertSupported(input)
    const repository = yield* InterlinearBibleRepository
    const active = yield* repository.findActiveCoverage(input)
    return new InterlinearBibleCoverageDto({
      resource: revisionDto(active),
      books: [...active.books],
      chaptersByBook: Object.fromEntries(
        Object.entries(active.chaptersByBook).map(([book, chapters]) => [book, [...chapters]])
      ),
      verseCountByBookChapter: active.verseCountByBookChapter,
    })
  })

export const readInterlinearBibleChapter = (input: InterlinearBibleLocation) =>
  Effect.gen(function* () {
    yield* assertSupported(input)
    const repository = yield* InterlinearBibleRepository
    const active = yield* repository.findActiveChapter(input)
    return new InterlinearBibleChapterDto({
      resource: revisionDto(active),
      book: active.book,
      chapter: active.chapter,
      verses: active.verses.map(
        verse =>
          new InterlinearChapterVerseDto({
            number: verse.number,
            tokens: verse.tokens.map(tokenDto),
          })
      ),
    })
  })

export const readInterlinearBibleCounts = (input: InterlinearBibleReferenceLookup) =>
  Effect.gen(function* () {
    yield* assertSupported(input)
    const repository = yield* InterlinearBibleRepository
    const active = yield* repository.findCountsByBook(input)
    return new InterlinearBibleCountsDto({
      resource: revisionDto(active),
      counts: active.counts.map(count => new InterlinearBibleBookCountDto(count)),
    })
  })

export const readInterlinearBibleOccurrences = (input: InterlinearBibleOccurrencesLookup) =>
  Effect.gen(function* () {
    yield* assertSupported(input)
    const repository = yield* InterlinearBibleRepository
    const active = yield* repository.findOccurrences(input)
    return new InterlinearBibleOccurrencesDto({
      resource: revisionDto(active),
      verses: active.verses.map(
        verse => new InterlinearOccurrenceVerseDto({ ...verse, tokens: verse.tokens.map(tokenDto) })
      ),
      nextCursor: active.nextCursor,
    })
  })
