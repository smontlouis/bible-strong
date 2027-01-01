import assert from 'node:assert/strict'
import test from 'node:test'

import { Effect } from 'effect'

import {
  ActiveInterlinearBiblePublicationUnavailable,
  InterlinearBibleChapterNotFound,
  type InterlinearBibleOccurrencesLookup,
  type InterlinearBibleRepositoryService,
} from '../../domain/interlinearBible'
import { makeResourceWebHandler } from '../app'

const resource = {
  versionId: 'BHG' as const,
  datasetId: 'STEP' as const,
  language: 'fr' as const,
  revision: 'bhg-interlinear-fr-v1',
  textRevision: 'bhg-text-v1',
  textSha256: '1'.repeat(64),
}

const occurrencesRead: InterlinearBibleOccurrencesLookup[] = []

const repository: InterlinearBibleRepositoryService = {
  findActiveCoverage: input =>
    input.language === 'fr'
      ? Effect.succeed({
          ...resource,
          books: [1],
          chaptersByBook: { 1: [1] },
          verseCountByBookChapter: { '1-1': 1 },
        })
      : Effect.fail(
          new ActiveInterlinearBiblePublicationUnavailable({
            versionId: input.versionId,
            language: input.language,
          })
        ),
  findActiveChapter: input =>
    input.language === 'fr' && input.book === 1 && input.chapter === 1
      ? Effect.succeed({
          ...resource,
          book: 1,
          chapter: 1,
          verses: [
            {
              number: 1,
              tokens: [
                {
                  id: 7,
                  ordinal: 0,
                  startOffset: 0,
                  length: 8,
                  segments: [
                    {
                      ordinal: 0,
                      startOffset: 0,
                      length: 8,
                      transliteration: 'bereshit',
                      lemma: 'רֵאשִׁית',
                      morphology: 'HNcfsa',
                      gloss: 'commencement',
                      identities: [{ kind: 'strong' as const, code: 'H07225' }],
                    },
                  ],
                },
              ],
            },
          ],
        })
      : Effect.fail(new InterlinearBibleChapterNotFound(input)),
  findCountsByBook: input =>
    Effect.succeed({
      ...resource,
      counts: input.reference === 'H7225' ? [{ book: 1, verseCount: 3 }] : [],
    }),
  findOccurrences: input =>
    Effect.sync(() => {
      occurrencesRead.push(input)
      return {
        ...resource,
        verses: [{ book: 1, chapter: 1, verse: 1, text: 'בְּרֵאשִׁית', tokens: [] }],
        nextCursor: 'bhg:1',
      }
    }),
}

test('serves the typed localized interlinear coverage and chapter contract', async () => {
  const { handler } = makeResourceWebHandler(undefined, undefined, {
    interlinearBible: repository,
  })

  const coverage = await handler(
    new Request('http://resource.local/v1/interlinear-bibles/BHG/languages/fr/coverage')
  )
  assert.equal(coverage.status, 200)
  assert.deepEqual(await coverage.json(), {
    resource: {
      kind: 'interlinear-index',
      ...resource,
    },
    books: [1],
    chaptersByBook: { 1: [1] },
    verseCountByBookChapter: { '1-1': 1 },
  })

  const chapter = await handler(
    new Request('http://resource.local/v1/interlinear-bibles/BHG/languages/fr/books/1/chapters/1')
  )
  assert.equal(chapter.status, 200)
  assert.deepEqual(await chapter.json(), {
    resource: { kind: 'interlinear-index', ...resource },
    book: 1,
    chapter: 1,
    verses: [
      {
        number: 1,
        tokens: [
          {
            id: 7,
            ordinal: 0,
            startOffset: 0,
            length: 8,
            segments: [
              {
                ordinal: 0,
                startOffset: 0,
                length: 8,
                transliteration: 'bereshit',
                lemma: 'רֵאשִׁית',
                morphology: 'HNcfsa',
                gloss: 'commencement',
                identities: [{ kind: 'strong', code: 'H07225' }],
              },
            ],
          },
        ],
      },
    ],
  })
  assert.equal(chapter.headers.get('x-resource-revision'), resource.revision)
})

test('maps inactive and missing interlinear content to actionable problems', async () => {
  const { handler } = makeResourceWebHandler(undefined, undefined, {
    interlinearBible: repository,
  })
  const inactive = await handler(
    new Request('http://resource.local/v1/interlinear-bibles/BHG/languages/en/coverage')
  )
  assert.equal(inactive.status, 503)
  assert.equal((await inactive.json()).code, 'INTERLINEAR_PUBLICATION_INACTIVE')

  const missing = await handler(
    new Request('http://resource.local/v1/interlinear-bibles/BHG/languages/fr/books/1/chapters/2')
  )
  assert.equal(missing.status, 404)
  assert.equal((await missing.json()).code, 'INTERLINEAR_CHAPTER_NOT_FOUND')
})

test('serves the concordance of a word: its count of verses, then their text page by page', async () => {
  const { handler } = makeResourceWebHandler(undefined, undefined, {
    interlinearBible: repository,
  })
  const word = 'http://resource.local/v1/interlinear-bibles/BHG/languages/fr/identities'
  const counts = await handler(new Request(`${word}/H7225/counts`))
  assert.equal(counts.status, 200)
  assert.deepEqual(await counts.json(), {
    resource: { kind: 'interlinear-index', ...resource },
    counts: [{ book: 1, verseCount: 3 }],
  })
  assert.ok(counts.headers.get('etag'))

  const page = await handler(
    new Request(`${word}/H2148v/occurrences?book=1&limit=60&cursor=bhg:12`)
  )
  assert.equal(page.status, 200)
  assert.deepEqual(await page.json(), {
    resource: { kind: 'interlinear-index', ...resource },
    verses: [{ book: 1, chapter: 1, verse: 1, text: 'בְּרֵאשִׁית', tokens: [] }],
    nextCursor: 'bhg:1',
  })
  assert.deepEqual(occurrencesRead.at(-1), {
    versionId: 'BHG',
    language: 'fr',
    reference: 'H2148v',
    book: 1,
    limit: 60,
    cursor: 'bhg:12',
  })

  for (const invalid of [
    '7225/counts',
    'H7225/occurrences?limit=501',
    'H7225/occurrences?cursor=x',
  ]) {
    assert.equal((await handler(new Request(`${word}/${invalid}`))).status, 400, invalid)
  }
})
