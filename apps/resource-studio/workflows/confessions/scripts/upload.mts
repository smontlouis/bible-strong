// Puts the texts of « Une foi, des traditions » in the public media bucket: the immutable files
// first, the catalog last. They are the application's own files, without their indentation.
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import {
  CATALOG_CACHE_CONTROL, pendingUploads, putImmutableCopies, unreachableAddresses, wranglerPut, type MediaUpload,
} from '../../../src/mediaUpload'

const BUCKET = 'bible-strong-media-prod'
const HOST = 'https://media.bible-strong.app/'
const SOURCE = new URL('../../../../expo/src/features/confessions/content/', import.meta.url).pathname
const OUT = new URL('../../../outputs/confessions/', import.meta.url).pathname
const BUILD = path.join(OUT, 'build')
// Beside the build, which each run makes again.
const LEDGER = path.join(OUT, 'upload-ledger.json')
const CATALOG = 'confessions/catalog.json'
const TYPE = 'application/json; charset=utf-8'

const write = (key: string, text: string) => {
  const file = path.join(BUILD, key)
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, text)
  return file
}

const languages: Record<string, { hash: string; bytes: number }> = {}
const files = readdirSync(SOURCE).flatMap((name): MediaUpload[] => {
  const language = /^confessions\.([a-z]{2})\.json$/.exec(name)?.[1]
  if (!language) return []
  const text = JSON.stringify(JSON.parse(readFileSync(path.join(SOURCE, name), 'utf8')))
  const sha256 = createHash('sha256').update(text).digest('hex')
  const hash = sha256.slice(0, 12)
  const key = `confessions/${language}/${hash}.json`
  languages[language] = { hash, bytes: Buffer.byteLength(text) }
  return [{ key, file: write(key, text), sha256, url: HOST + key }]
})
if (!languages.fr) throw new Error(`No French text in ${SOURCE}`)
const catalog = write(
  CATALOG,
  JSON.stringify({ format: 'bible-strong-confessions-catalog', version: 1, languages })
)

const pending = await pendingUploads(files, LEDGER)
console.log(`${files.length} files, ${pending.length} to put:`, languages)
if (process.argv.includes('--dry-run')) process.exit(0)
await putImmutableCopies(BUCKET, pending, LEDGER, TYPE)
const unreachable = await unreachableAddresses(files.map(({ url }) => url))
if (unreachable.length) {
  console.error('unreachable, catalog not put:', unreachable)
  process.exit(1)
}
await wranglerPut(BUCKET, CATALOG, catalog, TYPE, CATALOG_CACHE_CONTROL)
console.log('catalog put:', HOST + CATALOG)
