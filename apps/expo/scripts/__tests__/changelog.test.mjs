import assert from 'node:assert/strict'
import test from 'node:test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  buildEntry,
  decodeFirestore,
  encodeFirestore,
  legacyDocument,
  parseDate,
  parseFrontmatter,
  plainText,
  readBundledCovers,
  readChangelog,
} from '../lib/changelog.mjs'

const md = (header, body = 'Texte.') => parseFrontmatter(`---\n${header}\n---\n${body}\n`)

test('reads the header and the Markdown body', () => {
  const { meta, body } = parseFrontmatter(
    '---\ntitle: Bible Strong : quoi de neuf ?\ndate: 2026-12-11\n---\n## Titre\n\n- un\n'
  )
  assert.deepEqual(meta, { title: 'Bible Strong : quoi de neuf ?', date: '2026-12-11' })
  assert.equal(body, '## Titre\n\n- un')
  assert.deepEqual(parseFrontmatter('---\n---\nTexte'), { meta: {}, body: 'Texte' })
  assert.throws(() => parseFrontmatter('pas de header'), /missing the --- header/)
})

test('a day alone is published that morning, a time is kept', () => {
  assert.equal(parseDate('2026-12-11', 'f'), Date.parse('2026-12-11T08:00:00Z'))
  assert.equal(parseDate('2026-12-01T10:53:32.749Z', 'f'), 1796122412749)
  assert.throws(() => parseDate('demain', 'f'), /unreadable date/)
})

test('builds a message with its English text and its button', () => {
  const entry = buildEntry({
    id: '2026-12-11-plan',
    kind: 'message',
    file: 'messages/2026-12-11-plan.md',
    fr: md(
      'date: 2026-12-11\ntitle: Votre plan\ncta: Créer mon plan\nctaLink: /plans\nminVersion: 28.3.17',
      'Bonjour'
    ),
    en: md('title: Your plan\ncta: Create my plan', 'Hello'),
  })
  assert.deepEqual(entry, {
    id: '2026-12-11-plan',
    kind: 'message',
    publishedAt: Date.parse('2026-12-11T08:00:00Z'),
    title: { fr: 'Votre plan', en: 'Your plan' },
    body: { fr: 'Bonjour', en: 'Hello' },
    cta: { label: { fr: 'Créer mon plan', en: 'Create my plan' }, link: '/plans' },
    minVersion: '28.3.17',
  })
})

test('refuses what the app could not show', () => {
  const build = (kind, header, en) =>
    buildEntry({ id: 'x', kind, file: 'x.md', fr: md(header), en })
  assert.throws(() => build('message', 'date: 2026-12-11'), /needs a title/)
  assert.throws(() => build('update', 'date: 2026-12-11'), /version or a title/)
  assert.throws(() => build('update', 'date: 2026-12-11\nversion: 28.3'), /not x.y.z/)
  assert.throws(
    () => build('update', 'date: 2026-12-11\nversion: 28.3.1\ntitel: Oups'),
    /unknown header « titel »/
  )
  assert.throws(() => build('message', 'date: 2026-12-11\ntitle: T\ncta: Go'), /go together/)
  assert.throws(
    () => build('message', 'date: 2026-12-11\ntitle: T\ncta: Go\nctaLink: plans'),
    /app path/
  )
  assert.throws(() => build('message', 'date: 2026-12-11\ntitle: T', md('cta: Go')), /title too/)
  assert.equal(build('update', 'date: 2026-12-11\nversion: 28.3.17').title, undefined)
})

test('gives the old app versions plain text', () => {
  assert.equal(
    plainText(
      '## Nouveau\n\n- **Plans** à votre [rythme](/plans), voir [le site](https://bible-strong.app)\n> Psaume 119.105'
    ),
    'Nouveau\n\n• Plans à votre rythme, voir le site (https://bible-strong.app)\nPsaume 119.105'
  )
  const legacy = legacyDocument({
    publishedAt: 5,
    kind: 'message',
    title: { fr: 'T' },
    body: { fr: '*a*' },
  })
  assert.deepEqual(legacy, {
    date: '5',
    type: 'info',
    title: 'T',
    title_en: 'T',
    description: 'a',
    description_en: 'a',
  })
})

test('encodes for Firestore and back', () => {
  const value = { id: 'a', publishedAt: 3, title: { fr: 'x' }, list: ['y'] }
  assert.deepEqual(decodeFirestore(encodeFirestore(value)), value)
})

test('a cover is a bundled illustration or an https address', () => {
  const build = cover =>
    buildEntry({
      id: 'x',
      kind: 'message',
      file: 'x.md',
      fr: md(`date: 2026-12-11\ntitle: T\ncover: ${cover}`),
      covers: ['lecture'],
    }).cover
  assert.equal(build('lecture'), 'lecture')
  assert.equal(build('https://example.com/a.webp'), 'https://example.com/a.webp')
  assert.throws(() => build('inconnue'), /bundled cover \(lecture\)/)
  assert.throws(() => build('http://example.com/a.webp'), /neither an https/)
})

test('the repository changelog reads without error, newest first', () => {
  const here = path.dirname(fileURLToPath(import.meta.url))
  const root = path.resolve(here, '../../../../changelog')
  const covers = readBundledCovers(path.resolve(here, '../../src/features/news/newsCovers.ts'))
  assert.ok(covers.includes('lecture'))
  const entries = readChangelog(root, { covers })
  assert.ok(entries.length > 100)
  for (let i = 1; i < entries.length; i++)
    assert.ok(entries[i - 1].publishedAt >= entries[i].publishedAt)
  assert.equal(new Set(entries.map(entry => entry.id)).size, entries.length)
})
