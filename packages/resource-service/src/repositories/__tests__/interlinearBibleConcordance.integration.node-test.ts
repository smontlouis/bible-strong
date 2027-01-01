import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { Effect } from 'effect'
import type { Kysely } from 'kysely'

import { createIsolatedPostgres } from '../../database/__tests__/isolatedPostgresTestSupport'
import type { ResourceDatabase } from '../../database/types'
import { makeKyselyInterlinearBibleRepository } from '../interlinearBibleRepository'

const runIntegration = process.env.RESOURCE_INTEGRATION === '1'
const connectionString =
  process.env.RESOURCE_DATABASE_URL ??
  'postgresql://bible_strong:bible_strong@127.0.0.1:54329/bible_strong'

const TEXT_SHA256 = '1'.repeat(64)

const insertPublication = async (
  database: Kysely<ResourceDatabase>,
  identity: string,
  metadata: Record<string, unknown>
) =>
  (
    await database
      .insertInto('resource_publications')
      .values({
        resource_identity: identity,
        resource_kind: identity.split(':')[0]!,
        revision: `${identity}-r1`,
        language: 'fr',
        status: 'active',
        canonical_sha256: '4'.repeat(64),
        offline_artifact_sha256: '5'.repeat(64),
        provenance: { source: 'integration-test', imported_at: new Date(0).toISOString() },
        rights: { holder: 'integration-test', online: true, offline: true },
        metadata,
      })
      .returning('id')
      .executeTakeFirstOrThrow()
  ).id

type Word = [kind: string, code: string][]
// The verses of an index in the order of the canon, their words by the Strong that name them.
const VERSES: { at: [number, number, number]; words: Word[] }[] = [
  {
    at: [1, 1, 1],
    words: [
      [['strong', 'H7225']],
      [
        ['strong', 'H1254'],
        ['dstrong', 'H1254A'],
      ],
    ],
  },
  // Read twice in one verse, once under two kinds: the verse counts once.
  {
    at: [1, 3, 8],
    words: [
      [
        ['strong', 'H1980'],
        ['estrong', 'H1980'],
        ['dstrong', 'H1980G'],
      ],
      [
        ['strong', 'H1980'],
        ['dstrong', 'H1980H'],
      ],
      [['strong', 'H7225']],
    ],
  },
  {
    at: [1, 5, 22],
    words: [
      [
        ['strong', 'H1980'],
        ['dstrong', 'H1980G'],
      ],
    ],
  },
  {
    at: [19, 1, 1],
    words: [
      [['strong', 'H0376']],
      [
        ['strong', 'H1980'],
        ['dstrong', 'H1980G'],
      ],
    ],
  },
  // Two men told apart by the case of a letter.
  { at: [38, 1, 1], words: [[['dstrong', 'H2148V']], [['dstrong', 'H2148v']]] },
]

const seed = async (database: Kysely<ResourceDatabase>) => {
  const textMetadata = { text_revision: 'text-r1', text_sha256: TEXT_SHA256 }
  const bibleId = await insertPublication(database, 'bible-text:BHG', textMetadata)
  const indexId = await insertPublication(database, 'interlinear-index:BHG:fr', {
    dataset_id: 'STEP',
    language: 'fr',
    ...textMetadata,
  })
  let wordId = 0
  for (const [position, { at, words }] of VERSES.entries()) {
    const [book, chapter, verse] = at
    const location = { book, chapter, verse }
    await database
      .insertInto('bible_verses')
      .values({ publication_id: bibleId, ...location, text: `texte ${at.join('.')}` })
      .execute()
    await database
      .insertInto('interlinear_bible_verses')
      .values({ publication_id: indexId, verse_id: position + 1, ...location })
      .execute()
    for (const [ordinal, identities] of words.entries()) {
      wordId += 1
      const span = { ordinal, start_offset: ordinal * 6, length: 5 }
      await database
        .insertInto('interlinear_bible_tokens')
        .values({ publication_id: indexId, token_id: wordId, verse_id: position + 1, ...span })
        .execute()
      await database
        .insertInto('interlinear_bible_segments')
        .values({
          publication_id: indexId,
          segment_id: wordId + 100,
          token_id: wordId,
          ordinal: 0,
          start_offset: 0,
          length: 5,
          transliteration: `mot ${wordId}`,
          lemma: '',
          morphology: 'HVqal',
          gloss: '',
        })
        .execute()
      await database
        .insertInto('interlinear_bible_segment_identities')
        .values(
          identities.map(([kind, code], identity_order) => ({
            publication_id: indexId,
            segment_id: wordId + 100,
            identity_order,
            kind,
            code,
          }))
        )
        .execute()
    }
  }
}

describe('BHG concordance', { skip: !runIntegration }, () => {
  it('counts the verses of a word and reads them page by page, with its tokens alone', async () => {
    const postgres = await createIsolatedPostgres(connectionString, 'interlinear_concordance')
    try {
      await seed(postgres.database)
      const repository = makeKyselyInterlinearBibleRepository(postgres.database)
      const index = { versionId: 'BHG', language: 'fr' } as const
      const countsOf = async (reference: string) =>
        (await Effect.runPromise(repository.findCountsByBook({ ...index, reference }))).counts
      const pageOf = async (reference: string, options: object = {}) => {
        const page = await Effect.runPromise(
          repository.findOccurrences({ ...index, reference, ...options })
        )
        return {
          verses: page.verses.map(verse => [
            verse.text,
            verse.tokens.map(token => token.segments[0]!.transliteration),
          ]),
          nextCursor: page.nextCursor,
        }
      }

      assert.deepEqual(await countsOf('H1980'), [
        { book: 1, verseCount: 2 },
        { book: 19, verseCount: 1 },
      ])
      assert.deepEqual(await countsOf('H1980H'), [{ book: 1, verseCount: 1 }])
      assert.deepEqual(await countsOf('H2148v'), [{ book: 38, verseCount: 1 }])
      assert.deepEqual(await countsOf('H9999'), [])

      assert.deepEqual(await pageOf('H1980', { limit: 2 }), {
        verses: [
          ['texte 1.3.8', ['mot 3', 'mot 4']],
          ['texte 1.5.22', ['mot 6']],
        ],
        nextCursor: 'bhg:3',
      })
      assert.deepEqual(await pageOf('H1980', { limit: 2, cursor: 'bhg:3' }), {
        verses: [['texte 19.1.1', ['mot 8']]],
        nextCursor: undefined,
      })
      assert.deepEqual(await pageOf('H1980G', { book: 19 }), {
        verses: [['texte 19.1.1', ['mot 8']]],
        nextCursor: undefined,
      })
      assert.deepEqual(await pageOf('H9999'), { verses: [], nextCursor: undefined })

      const chapter = await Effect.runPromise(
        repository.findActiveChapter({ ...index, book: 1, chapter: 3 })
      )
      assert.deepEqual(
        chapter.verses.map(({ number, tokens }) => [number, tokens.length]),
        [[8, 3]]
      )
      assert.deepEqual(chapter.verses[0]!.tokens[0]!.segments[0]!.identities, [
        { kind: 'strong', code: 'H1980' },
        { kind: 'estrong', code: 'H1980' },
        { kind: 'dstrong', code: 'H1980G' },
      ])
    } finally {
      await postgres.dispose()
    }
  })
})
