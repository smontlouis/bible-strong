import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, it } from 'node:test'

import { zipSync } from 'fflate'
import initSqlJs from 'sql.js'

import {
  validatePublicationBundle,
  type CanonicalChapterIntroductionsPublication,
  type ChapterIntroductionsPublicationBundleManifest,
} from '../publicationBundle'

type Row = { book: number; chapter: number; language: 'fr' | 'en'; document?: unknown }

const sha256 = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex')
const revision = 'chapter-introductions-test'

const document = (book: number, chapter: number, language: 'fr' | 'en') => ({
  version: 'chapter-intro-1',
  book,
  chapter,
  language,
  bible: language === 'fr' ? 'LSG' : 'KJV',
  before: language === 'fr' ? 'Le billet ouvre sur un vœu.' : 'The letter opens with a wish.',
  movements: [
    { start: 1, title: 'Le vœu', summary: 'L’ancien salue Gaïus.' },
    { start: 9, title: 'Diotrèphe', summary: 'Un responsable refuse les frères.' },
  ],
  notice: [{ text: 'Le mot vérité.', keyword: null }],
  reflection: null,
  model: 'anthropic/claude-sonnet-5-5',
  createdAt: '2026-11-29T00:00:00.000Z',
})

const makeSqlite = async (rows: Row[], counts: { chapters: number; documents: number }) => {
  const SQL = await initSqlJs()
  const database = new SQL.Database()
  try {
    database.run(`
      CREATE TABLE chapter_introductions (
        book INTEGER NOT NULL,
        chapter INTEGER NOT NULL,
        language TEXT NOT NULL,
        document TEXT NOT NULL,
        PRIMARY KEY (book, chapter, language)
      );
      CREATE TABLE RESOURCE_METADATA (
        resource_id TEXT NOT NULL,
        revision TEXT NOT NULL,
        schema_version INTEGER NOT NULL,
        document_version TEXT NOT NULL,
        chapters_count INTEGER NOT NULL,
        documents_count INTEGER NOT NULL
      );
    `)
    for (const row of rows)
      database.run('INSERT INTO chapter_introductions VALUES (?, ?, ?, ?)', [
        row.book,
        row.chapter,
        row.language,
        JSON.stringify(row.document ?? document(row.book, row.chapter, row.language)),
      ])
    database.run('INSERT INTO RESOURCE_METADATA VALUES (?, ?, 1, ?, ?, ?)', [
      'chapter-introductions',
      revision,
      'chapter-introductions-2',
      counts.chapters,
      counts.documents,
    ])
    return database.export()
  } finally {
    database.close()
  }
}

/** A bundle as the studio writes it, with the rows given and the counts they imply. */
const writeBundle = async (root: string, rows: Row[]) => {
  const counts = {
    chapters: new Set(rows.map(row => `${row.book}:${row.chapter}`)).size,
    documents: rows.length,
  }
  const content = await makeSqlite(rows, counts)
  const canonicalValue: CanonicalChapterIntroductionsPublication = {
    format: 'bible-strong-canonical-chapter-introductions',
    schemaVersion: 1,
    revision,
    contentSha256: sha256(content),
    counts,
  }
  const canonical = `${JSON.stringify(canonicalValue)}\n`
  const offline = zipSync({ 'chapter-introductions.sqlite': content })
  await mkdir(path.join(root, 'canonical'), { recursive: true })
  await mkdir(path.join(root, 'offline'), { recursive: true })
  await writeFile(path.join(root, 'canonical/chapter-introductions.json'), canonical)
  await writeFile(path.join(root, 'offline/chapter-introductions.sqlite.zip'), offline)
  const manifest: ChapterIntroductionsPublicationBundleManifest = {
    format: 'bible-strong-resource-publication',
    schemaVersion: 1,
    identity: {
      kind: 'chapter-introductions',
      resourceId: 'CHAPTER_INTRODUCTIONS',
      language: 'mul',
    },
    revision,
    canonical: {
      path: 'canonical/chapter-introductions.json',
      mediaType: 'application/json',
      schemaVersion: 1,
      sha256: sha256(canonical),
      bytes: Buffer.byteLength(canonical),
    },
    offlineArtifact: {
      path: 'offline/chapter-introductions.sqlite.zip',
      mediaType: 'application/zip',
      entry: 'chapter-introductions.sqlite',
      sha256: sha256(offline),
      bytes: offline.byteLength,
      contentSha256: sha256(content),
    },
    provenance: {
      generator: 'bible-lexicon-maker',
      sourceVersion: revision,
      sourceSha256: sha256(content),
      generatedAt: '2026-11-30T00:00:00.000Z',
    },
    rights: {
      holder: 'Bible Strong',
      termsReference: 'Introductions écrites par Bible Strong.',
      attribution: 'Introductions des chapitres Bible Strong',
      online: true,
      offline: true,
    },
    deliveryCapabilities: { onlineAccess: true, offlineDownload: true },
    counts,
  }
  await writeFile(path.join(root, 'manifest.json'), `${JSON.stringify(manifest)}\n`)
  return manifest
}

const withBundle = async (rows: Row[], check: (root: string) => Promise<void>) => {
  const root = await mkdtemp(path.join(tmpdir(), 'chapter-introductions-publication-'))
  try {
    await writeBundle(root, rows)
    await check(root)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

const both = (book: number, chapter: number): Row[] => [
  { book, chapter, language: 'en' },
  { book, chapter, language: 'fr' },
]

describe('chapter introductions publication bundle', () => {
  it('validates a bundle whose chapters are introduced in every language', async () => {
    await withBundle([...both(64, 1), ...both(1, 50)], async root => {
      const validated = await validatePublicationBundle(root)
      assert.equal(validated.manifest.identity.kind, 'chapter-introductions')
      assert.equal(validated.canonical.format, 'bible-strong-canonical-chapter-introductions')
    })
  })

  it('refuses a chapter missing in one of the languages the artifact holds', async () => {
    await withBundle(
      [...both(64, 1), { book: 1, chapter: 1, language: 'fr' }],
      async root =>
        void (await assert.rejects(
          validatePublicationBundle(root),
          /OFFLINE_ARTIFACT_CONTENT_MISMATCH:LANGUAGE_MISSING:1:1:en/
        ))
    )
  })

  it('refuses a chapter its book does not have', async () => {
    // 3 John has one chapter; Genesis has fifty.
    for (const [book, chapter] of [
      [64, 2],
      [1, 51],
    ] as const)
      await withBundle(
        both(book, chapter),
        async root =>
          void (await assert.rejects(
            validatePublicationBundle(root),
            new RegExp(`OFFLINE_ARTIFACT_CONTENT_MISMATCH:CHAPTER_OUT_OF_BOOK:${book}:${chapter}`)
          ))
      )
  })

  it('refuses a document stored under another chapter, and one the domain refuses', async () => {
    await withBundle(
      [{ book: 64, chapter: 1, language: 'fr', document: document(1, 1, 'fr') }],
      async root =>
        void (await assert.rejects(
          validatePublicationBundle(root),
          /OFFLINE_ARTIFACT_CONTENT_MISMATCH:CHAPTER_INTRODUCTION_IDENTITY:64:1:fr/
        ))
    )
    await withBundle(
      [
        {
          book: 64,
          chapter: 1,
          language: 'fr',
          document: { ...document(64, 1, 'fr'), movements: [] },
        },
      ],
      async root =>
        void (await assert.rejects(
          validatePublicationBundle(root),
          /OFFLINE_ARTIFACT_SCHEMA_INVALID/
        ))
    )
  })
})
