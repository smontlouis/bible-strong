import {
  BookIntroductionResponseDto,
  decodeBookIntroductionDocument,
  type BookIntroductionLanguage,
} from '@bible-strong/resource-domain/contracts/bookIntroductionContract'
import { Context, Data, Effect } from 'effect'

export class ActiveBookIntroductionsPublicationUnavailable extends Data.TaggedError(
  'ActiveBookIntroductionsPublicationUnavailable'
) {}

/** The active publication has no introduction for this book in this language. */
export class BookIntroductionNotFound extends Data.TaggedError('BookIntroductionNotFound') {}

export class BookIntroductionsRepositoryFailure extends Data.TaggedError(
  'BookIntroductionsRepositoryFailure'
)<{
  readonly cause: unknown
}> {}

export type BookIntroductionsRepositoryError =
  | ActiveBookIntroductionsPublicationUnavailable
  | BookIntroductionNotFound
  | BookIntroductionsRepositoryFailure

export type BookIntroductionInput = {
  readonly book: number
  readonly language: BookIntroductionLanguage
}

export type ActiveBookIntroduction = {
  readonly revision: string
  readonly document: unknown
}

export type BookIntroductionsRepositoryService = {
  findIntroduction: (
    input: BookIntroductionInput
  ) => Effect.Effect<ActiveBookIntroduction, BookIntroductionsRepositoryError>
}

export class BookIntroductionsRepository extends Context.Tag('BookIntroductionsRepository')<
  BookIntroductionsRepository,
  BookIntroductionsRepositoryService
>() {}

export const readBookIntroductionOf = (input: BookIntroductionInput) =>
  Effect.gen(function* () {
    const repository = yield* BookIntroductionsRepository
    const { revision, document } = yield* repository.findIntroduction(input)
    const introduction = yield* Effect.try({
      try: () => decodeBookIntroductionDocument(document),
      catch: cause => new BookIntroductionsRepositoryFailure({ cause }),
    })
    return new BookIntroductionResponseDto({
      book: input.book,
      language: input.language,
      revision,
      introduction,
    })
  })
