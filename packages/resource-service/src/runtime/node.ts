import { HttpApiBuilder, HttpApiSwagger, HttpMiddleware } from '@effect/platform'
import * as NodeHttpServer from '@effect/platform-node/NodeHttpServer'
import * as NodeRuntime from '@effect/platform-node/NodeRuntime'
import { Effect, Layer } from 'effect'
import { createServer } from 'node:http'

import { makeLocalDatabase } from '../database/localDatabase'
import { BibleChapterRepository } from '../domain/bibleChapter'
import { BibleSearchRepository } from '../domain/bibleSearch'
import { NaveRepository } from '../domain/nave'
import { DictionaryRepository } from '../domain/dictionary'
import { StrongBibleRepository } from '../domain/strongBible'
import { InterlinearBibleRepository } from '../domain/interlinearBible'
import { StrongLexiconRepository } from '../domain/strongLexicon'
import { SupplementaryRepository } from '../domain/supplementary'
import { TimelineRepository } from '../domain/timeline'
import { noOpSearchAnalyticsSink, SearchAnalyticsSink } from '../domain/searchAnalytics'
import { ResourceApiLive } from '../http/app'
import { makeKyselyBibleChapterRepository } from '../repositories/bibleChapterRepository'
import { makeKyselyBibleSearchRepository } from '../repositories/bibleSearchRepository'
import { makeKyselyNaveRepository } from '../repositories/naveRepository'
import { makeKyselyDictionaryRepository } from '../repositories/dictionaryRepository'
import { makeKyselyStrongBibleRepository } from '../repositories/strongBibleRepository'
import { makeKyselyInterlinearBibleRepository } from '../repositories/interlinearBibleRepository'
import { makeKyselyStrongLexiconRepository } from '../repositories/strongLexiconRepository'
import { makeKyselySupplementaryRepository } from '../repositories/supplementaryRepository'
import { makeKyselyTimelineRepository } from '../repositories/timelineRepository'
import { makeKyselyStudyLinksRepository } from '../repositories/studyLinksRepository'
import { makeKyselyBookIntroductionsRepository } from '../repositories/bookIntroductionsRepository'
import { BookIntroductionsRepository } from '../domain/bookIntroductions'
import { StudyLinksRepository } from '../domain/studyLinks'
import { makeHttpTopicEmbeddingProvider } from '../search/topicEmbedding'
import {
  parseResourceCorsOrigins,
  RESOURCE_CORS_ALLOWED_HEADERS,
  RESOURCE_CORS_ALLOWED_METHODS,
  RESOURCE_CORS_EXPOSED_HEADERS,
} from '../http/cors'

const port = Number(process.env.RESOURCE_API_PORT ?? 8787)
const database = makeLocalDatabase({
  connectionString:
    process.env.RESOURCE_DATABASE_URL ??
    'postgresql://bible_strong:bible_strong@127.0.0.1:54329/bible_strong',
})
const topicEmbeddingProvider = makeHttpTopicEmbeddingProvider(
  process.env.RESOURCE_TOPIC_EMBEDDING_URL ?? 'http://127.0.0.1:8791'
)

const RepositoryLive = Layer.mergeAll(
  Layer.scoped(
    BibleChapterRepository,
    Effect.acquireRelease(Effect.succeed(makeKyselyBibleChapterRepository(database)), () =>
      Effect.promise(() => database.destroy())
    )
  ),
  Layer.succeed(
    BibleSearchRepository,
    makeKyselyBibleSearchRepository(database, {
      embeddingProvider: topicEmbeddingProvider,
      reportEmbeddingFailure: cause =>
        console.warn(
          JSON.stringify({
            message: 'topic embedding unavailable; semantic search skipped',
            model: topicEmbeddingProvider.model,
            error: cause instanceof Error ? cause.message : String(cause),
          })
        ),
    })
  ),
  Layer.succeed(NaveRepository, makeKyselyNaveRepository(database)),
  Layer.succeed(DictionaryRepository, makeKyselyDictionaryRepository(database)),
  Layer.succeed(StrongBibleRepository, makeKyselyStrongBibleRepository(database)),
  Layer.succeed(InterlinearBibleRepository, makeKyselyInterlinearBibleRepository(database)),
  Layer.succeed(StrongLexiconRepository, makeKyselyStrongLexiconRepository(database)),
  Layer.succeed(SupplementaryRepository, makeKyselySupplementaryRepository(database)),
  Layer.succeed(TimelineRepository, makeKyselyTimelineRepository(database)),
  Layer.succeed(StudyLinksRepository, makeKyselyStudyLinksRepository(database)),
  Layer.succeed(BookIntroductionsRepository, makeKyselyBookIntroductionsRepository(database)),
  Layer.succeed(SearchAnalyticsSink, noOpSearchAnalyticsSink)
)
const ApiLive = ResourceApiLive.pipe(Layer.provide(RepositoryLive))

const DocumentationLive = HttpApiSwagger.layer({ path: '/docs' }).pipe(Layer.provide(ApiLive))

const configuredOrigins = parseResourceCorsOrigins(process.env.RESOURCE_WEB_ORIGINS)
const corsAllowedOrigins =
  configuredOrigins.length > 0 || process.env.NODE_ENV === 'production' ? configuredOrigins : ['*']

const ServerLive = HttpApiBuilder.serve(
  HttpMiddleware.cors({
    allowedOrigins: corsAllowedOrigins,
    allowedMethods: [...RESOURCE_CORS_ALLOWED_METHODS],
    allowedHeaders: [...RESOURCE_CORS_ALLOWED_HEADERS],
    exposedHeaders: [...RESOURCE_CORS_EXPOSED_HEADERS],
    maxAge: 86400,
  })
).pipe(
  Layer.provide(Layer.merge(ApiLive, DocumentationLive)),
  Layer.provide(NodeHttpServer.layer(createServer, { host: '0.0.0.0', port }))
)

Layer.launch(ServerLive).pipe(NodeRuntime.runMain)
