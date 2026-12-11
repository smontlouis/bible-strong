// Reads the changelog written in Markdown under `changelog/` (see changelog/README.md) and turns
// it into the documents of the Firestore `news` collection that the app reads.
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

export const KINDS = { messages: 'message', updates: 'update' }

const FRENCH_KEYS = new Set([
  'date',
  'title',
  'version',
  'cover',
  'cta',
  'ctaLink',
  'minVersion',
  'legacyId',
  'draft',
])
const ENGLISH_KEYS = new Set(['title', 'cta'])
const VERSION = /^\d+\.\d+\.\d+$/
const COVER_NAME = /^[a-z0-9-]+$/

/** The names of the covers bundled with the app, as `newsCovers.ts` lists them. */
export function readBundledCovers(file) {
  const source = readFileSync(file, 'utf8')
  return [...source.matchAll(/^\s+'?([a-z0-9-]+)'?: require\(/gm)].map(match => match[1])
}

/** `---` / `key: value` lines / `---`, then the Markdown body. One level, no quoting needed. */
export function parseFrontmatter(text, file = 'entry') {
  const match = text.replace(/\r\n/g, '\n').match(/^---\n(?:([\s\S]*?)\n)?---\n?([\s\S]*)$/)
  if (!match) throw new Error(`${file}: missing the --- header ---`)
  const meta = {}
  for (const line of (match[1] ?? '').split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue
    const field = line.match(/^([A-Za-z]+):\s*(.*)$/)
    if (!field) throw new Error(`${file}: cannot read the header line « ${line} »`)
    meta[field[1]] = field[2].trim().replace(/^"(.*)"$/, '$1')
  }
  return { meta, body: match[2].trim() }
}

const fail = (file, message) => {
  throw new Error(`${file}: ${message}`)
}

const checkKeys = (meta, allowed, file) => {
  for (const key of Object.keys(meta))
    if (!allowed.has(key))
      fail(file, `unknown header « ${key} » (allowed: ${[...allowed].join(', ')})`)
}

/** A date alone (2026-12-11) is that day at 08:00 UTC; a time may be given (2026-12-11T14:30Z). */
export function parseDate(value, file) {
  if (!value) fail(file, 'a date is required')
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T08:00:00Z` : value
  const time = Date.parse(iso)
  if (Number.isNaN(time)) fail(file, `unreadable date « ${value} »`)
  return time
}

/** Builds one `news` document from the French file and its optional English sibling. */
export function buildEntry({ id, kind, fr, en, file, covers }) {
  const { meta, body } = fr
  checkKeys(meta, FRENCH_KEYS, file)
  if (en) checkKeys(en.meta, ENGLISH_KEYS, file.replace(/\.md$/, '.en.md'))
  if (!body) fail(file, 'the text is empty')
  if (kind === 'message' && !meta.title) fail(file, 'a message needs a title')
  if (kind === 'update' && !meta.title && !meta.version)
    fail(file, 'an update needs a version or a title')
  if (meta.version && !VERSION.test(meta.version))
    fail(file, `version « ${meta.version} » is not x.y.z`)
  if (meta.minVersion && !VERSION.test(meta.minVersion))
    fail(file, `minVersion « ${meta.minVersion} » is not x.y.z`)
  if (Boolean(meta.cta) !== Boolean(meta.ctaLink)) fail(file, 'cta and ctaLink go together')
  if (meta.ctaLink && !/^(\/|https:\/\/)/.test(meta.ctaLink))
    fail(file, 'ctaLink is an app path (/plans) or an https:// address')
  if (meta.cover && !meta.cover.startsWith('https://')) {
    if (!COVER_NAME.test(meta.cover) || (covers && !covers.includes(meta.cover)))
      fail(
        file,
        `cover « ${meta.cover} » is neither an https:// address nor a bundled cover` +
          (covers ? ` (${covers.join(', ')})` : '')
      )
  }
  if (en && meta.title && !en.meta.title) fail(file, 'the English file needs its title too')
  if (en && meta.cta && !en.meta.cta) fail(file, 'the English file needs its cta too')

  const localized = (french, english) => (english ? { fr: french, en: english } : { fr: french })
  const entry = {
    id,
    kind,
    publishedAt: parseDate(meta.date, file),
    body: localized(body, en?.body),
  }
  if (meta.title) entry.title = localized(meta.title, en?.meta.title)
  if (meta.version) entry.version = meta.version
  if (meta.cover) entry.cover = meta.cover
  if (meta.cta) entry.cta = { label: localized(meta.cta, en?.meta.cta), link: meta.ctaLink }
  if (meta.minVersion) entry.minVersion = meta.minVersion
  if (meta.legacyId) entry.legacyId = meta.legacyId
  return entry
}

/** Every entry of the folder, newest first. Drafts (`draft: true`) are left out. */
export function readChangelog(root, { covers } = {}) {
  const entries = []
  for (const [folder, kind] of Object.entries(KINDS)) {
    const directory = path.join(root, folder)
    const names = readdirSync(directory).filter(name => name.endsWith('.md'))
    const french = names.filter(name => !name.endsWith('.en.md'))
    for (const name of names.filter(name => name.endsWith('.en.md')))
      if (!french.includes(name.replace(/\.en\.md$/, '.md')))
        fail(path.join(folder, name), 'English file without its French file')
    for (const name of french) {
      const file = path.join(folder, name)
      const englishName = name.replace(/\.md$/, '.en.md')
      const read = item => parseFrontmatter(readFileSync(path.join(directory, item), 'utf8'), item)
      const fr = read(name)
      if (fr.meta.draft === 'true') continue
      const en = names.includes(englishName) ? read(englishName) : undefined
      entries.push(buildEntry({ id: name.replace(/\.md$/, ''), kind, fr, en, file, covers }))
    }
  }
  return entries.sort((a, b) => b.publishedAt - a.publishedAt)
}

/** Markdown as the plain text the old app versions show in their changelog sheet. */
export function plainText(markdown) {
  return markdown
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text, url) =>
      url.startsWith('/') ? text : `${text} (${url})`
    )
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1$2')
    .replace(/^- /gm, '• ')
    .replace(/^>\s?/gm, '')
    .trim()
}

/** The document the app versions before the Nouveautés page read, in the `changelog` collection. */
export function legacyDocument(entry) {
  return {
    date: String(entry.publishedAt),
    type: 'info',
    title: entry.title?.fr ?? `Version ${entry.version}`,
    title_en: entry.title?.en ?? entry.title?.fr ?? `Version ${entry.version}`,
    description: plainText(entry.body.fr),
    description_en: plainText(entry.body.en ?? entry.body.fr),
  }
}

/** Firestore REST encoding of a plain JSON value. */
export function encodeFirestore(value) {
  if (value === null) return { nullValue: null }
  if (typeof value === 'boolean') return { booleanValue: value }
  if (typeof value === 'number')
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value }
  if (typeof value === 'string') return { stringValue: value }
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encodeFirestore) } }
  return {
    mapValue: {
      fields: Object.fromEntries(Object.entries(value).map(([k, v]) => [k, encodeFirestore(v)])),
    },
  }
}

export function decodeFirestore(value) {
  if ('mapValue' in value)
    return Object.fromEntries(
      Object.entries(value.mapValue.fields ?? {}).map(([k, v]) => [k, decodeFirestore(v)])
    )
  if ('arrayValue' in value) return (value.arrayValue.values ?? []).map(decodeFirestore)
  if ('integerValue' in value) return Number(value.integerValue)
  for (const key of ['stringValue', 'doubleValue', 'booleanValue', 'nullValue'])
    if (key in value) return value[key]
  throw new Error(`Unknown Firestore value ${JSON.stringify(value)}`)
}

/** Stable comparison of two documents, key order aside. */
export const sameDocument = (a, b) => JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b))
const sortKeys = value =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(
        Object.keys(value)
          .sort()
          .map(key => [key, sortKeys(value[key])])
      )
    : value
