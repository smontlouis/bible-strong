// Puts the children's stories in the public media bucket: the immutable files first, what points to them last.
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
// The two objects that change: the stories, and what tells them aloud (audio/build.py).
const POINTERS = ['kids/catalog.json', 'kids/audio.json']
const TYPES: Record<string, string> = {
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.json': 'application/json; charset=utf-8',
}

const pointers = POINTERS.filter(key => existsSync(path.join(BUILD, key)))
if (!pointers.includes(POINTERS[0])) throw new Error('No build: run resources:kids-stories:build first')
const files = readdirSync(BUILD, { recursive: true, encoding: 'utf8' })
  .filter(key => !POINTERS.includes(key) && statSync(path.join(BUILD, key)).isFile())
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
  console.error(`${unreachable.length} unreachable, nothing points to them yet:`, unreachable.slice(0, 10))
  process.exit(1)
}
for (const key of pointers) {
  await wranglerPut(BUCKET, key, path.join(BUILD, key), TYPES['.json'], CATALOG_CACHE_CONTROL)
  console.log('put:', HOST + key)
}
