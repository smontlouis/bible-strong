// Puts the children's stories in the public media bucket: the immutable files first, the catalog last.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import {
  CATALOG_CACHE_CONTROL, pendingUploads, putImmutableCopies, unreachableAddresses, wranglerPut, type MediaUpload,
} from '../../../src/mediaUpload'

const BUCKET = 'bible-strong-media-prod'
const HOST = 'https://media.bible-strong.app/'
const OUT = new URL('../../../outputs/kids-stories/', import.meta.url).pathname
const BUILD = path.join(OUT, 'build')
// Beside the build, which each run makes again.
const LEDGER = path.join(OUT, 'upload-ledger.json')
const CATALOG = 'kids/catalog.json'
const TYPES: Record<string, string> = {
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.json': 'application/json; charset=utf-8',
}

if (!existsSync(path.join(BUILD, CATALOG))) throw new Error('No build: run resources:kids-stories:build first')
const files = readdirSync(BUILD, { recursive: true, encoding: 'utf8' })
  .filter(key => key !== CATALOG && statSync(path.join(BUILD, key)).isFile())
  .map((key): MediaUpload => {
    const file = path.join(BUILD, key)
    return { key, file, sha256: createHash('sha256').update(readFileSync(file)).digest('hex'), url: HOST + key }
  })
const pending = await pendingUploads(files, LEDGER)
const weight = pending.reduce((sum, { file }) => sum + statSync(file).size, 0)
console.log(`${files.length} files, ${pending.length} to put (${(weight / 1e6).toFixed(1)} MB), all under kids/`)
if (process.argv.includes('--dry-run')) process.exit(0)
for (const [extension, type] of Object.entries(TYPES))
  await putImmutableCopies(BUCKET, pending.filter(({ key }) => key.endsWith(extension)), LEDGER, type)
const unreachable = await unreachableAddresses(files.map(({ url }) => url))
if (unreachable.length) {
  console.error(`${unreachable.length} unreachable, catalog not put:`, unreachable.slice(0, 10))
  process.exit(1)
}
await wranglerPut(BUCKET, CATALOG, path.join(BUILD, CATALOG), TYPES['.json'], CATALOG_CACHE_CONTROL)
console.log('catalog put:', HOST + CATALOG)
