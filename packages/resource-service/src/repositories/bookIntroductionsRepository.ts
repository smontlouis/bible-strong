import { Effect } from 'effect'
import type { Kysely } from 'kysely'
import type { ResourceDatabase } from '../database/types'
import {
  ActiveBookIntroductionsPublicationUnavailable,
  BookIntroductionNotFound,
  BookIntroductionsRepositoryFailure,
  type BookIntroductionsRepositoryService,
} from '../domain/bookIntroductions'

export const makeKyselyBookIntroductionsRepository = (
  database: Kysely<ResourceDatabase>
): BookIntroductionsRepositoryService => ({
  findIntroduction: ({ book, language }) =>
    Effect.gen(function* () {
      const row = yield* Effect.tryPromise({
        try: () =>
          database
            .selectFrom('resource_publications as publication')
            .leftJoin('book_introductions as introduction', join =>
              join
                .onRef('introduction.publication_id', '=', 'publication.id')
                .on('introduction.book', '=', book)
                .on('introduction.language', '=', language)
            )
            .select(['publication.revision', 'introduction.document'])
            // The identity, not the kind: one active publication per identity is indexed.
            .where('publication.resource_identity', '=', 'book-introductions')
            .where('publication.status', '=', 'active')
            .executeTakeFirst(),
        catch: cause => new BookIntroductionsRepositoryFailure({ cause }),
      })
      if (!row) return yield* new ActiveBookIntroductionsPublicationUnavailable()
      if (!row.document) return yield* new BookIntroductionNotFound()
      return { revision: row.revision, document: row.document }
    }),
})
