// Makes the files of « Bible Strong Kids » as the media host serves them. See ../README.md.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import {
  buildIndex, buildTexts, extensionOf, fileKey, hashOf, KIDS_FORMAT, KIDS_LANGUAGES, KIDS_VERSION, parseTexts,
  type KidsFile, type SourceCatalog,
} from '../../../src/kidsStories'

const REPOSITORY = new URL('../../../../../', import.meta.url).pathname
// sharp is a dependency of the Resource service, which makes the share pictures.
const sharp = createRequire(path.join(REPOSITORY, 'packages/resource-service/package.json'))('sharp')

const argument = (name: string) => {
  const at = process.argv.indexOf(`--${name}`)
  return at < 0 ? undefined : process.argv[at + 1]
}
const required = (name: string) => {
  const value = argument(name)
  if (!value) throw new Error(`--${name} is missing (see the README)`)
  return path.resolve(value)
}
const MEDIA = required('media')
const TEXTS = required('texts')
const ORIGINALS = argument('originals')
const OUT = new URL('../../../outputs/kids-stories/', import.meta.url).pathname
const ENCODED = path.join(OUT, 'encoded')
const BUILD = path.join(OUT, 'build')
const AT_ONCE = 6
/** What the share pictures of the public site are made at: their renderer reads no AVIF. */
const SHARE = { size: 640, quality: 80 }

const json = <T>(file: string): T => JSON.parse(readFileSync(file, 'utf8')) as T
const catalog = json<SourceCatalog>(path.join(MEDIA, 'catalogue.json'))
const entities = json<Record<string, { u?: string | null }>>(path.join(MEDIA, 'people.json'))
const previews = json<Record<'t' | 'v' | 'd', Record<string, string>> & { p: Record<string, string[]> }>(
  path.join(MEDIA, 'previews.json')
)

/** Page name → its master, painted at 1254 px. */
const masters = new Map(
  ORIGINALS
    ? readFileSync(ORIGINALS, 'utf8').trim().split('\n').map(line => {
        const [name, file] = line.split('\t')
        return [
          name.replace(/^p\//, '').replace(/\.\w+$/, ''),
          path.resolve(path.dirname(ORIGINALS), file),
        ] as const
      })
    : []
)

type Picture = { name: string; source: string; size?: number; quality?: number }
const pictures: Picture[] = []
const names = (folder: string) =>
  readdirSync(path.join(MEDIA, folder)).filter(file => file.endsWith('.webp')).map(file => file.slice(0, -5))
const fromMedia = (name: string) => path.join(MEDIA, `${name}.webp`)
for (const { k, h } of catalog.series)
  for (const { e, n, c } of h) {
    const page = (number: number) =>
      masters.get(`${k}-${e}-${number}`) ?? (ORIGINALS ? '' : fromMedia(`p/${k}-${e}-${number}`))
    pictures.push({ name: `t/${k}-${e}`, source: ORIGINALS ? page(c) : fromMedia(`t/${k}-${e}`), size: 420, quality: 52 })
    for (let number = 1; number <= n; number++)
      pictures.push({ name: `p/${k}-${e}-${number}`, source: page(number), size: 900, quality: 50 })
  }
for (const { s } of catalog.people) pictures.push({ name: `v/${s}`, source: fromMedia(`v/${s}`), quality: 58 })
for (const name of names('d')) pictures.push({ name: `d/${name}`, source: fromMedia(`d/${name}`), quality: 60 })
for (const folder of ['a', 'b', 'b/low'])
  for (const name of names(folder)) pictures.push({ name: `${folder}/${name}`, source: fromMedia(`${folder}/${name}`) })

const missing = pictures.filter(({ source }) => !source || !existsSync(source)).map(({ name }) => name)
if (missing.length) {
  console.error(`${missing.length} pictures have no source:`, missing.slice(0, 10).join(', '))
  if (!process.argv.includes('--sample')) process.exit(1)
}

const preview = (name: string) => {
  const [folder, ...rest] = name.split('/')
  const file = rest.join('/')
  if (folder === 't' || folder === 'v' || folder === 'd') return previews[folder][file]
  if (folder !== 'p') return undefined
  const cut = file.lastIndexOf('-')
  return previews.p[file.slice(0, cut)]?.[Number(file.slice(cut + 1)) - 1]
}

/** Story → the page whose painting is its cover. */
const covers = catalog.series.flatMap(({ k, h }) =>
  h.map(({ e, c }) => ({ story: `${k}-${e}`, page: `p/${k}-${e}-${c}` }))
)

rmSync(BUILD, { recursive: true, force: true })
const write = (key: string, bytes: Buffer | string) => {
  const file = path.join(BUILD, key)
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, bytes)
}

const files: Record<string, KidsFile> = {}
const queue = pictures.filter(({ name }) => !missing.includes(name))
const total = queue.length
let done = 0
const encode = async ({ name, source, size, quality }: Picture) => {
  if (extensionOf(name) === 'webp') return readFileSync(source)
  const kept = path.join(ENCODED, `${name}.q${quality}.avif`)
  // An interrupted build resumes: a picture is made again only when its master is newer.
  if (existsSync(kept) && statSync(kept).mtimeMs > statSync(source).mtimeMs) return readFileSync(kept)
  let image = sharp(source)
  if (size) image = image.resize(size, size, { kernel: 'lanczos3' })
  const bytes: Buffer = await image.avif({ quality, effort: 4, chromaSubsampling: '4:2:0' }).toBuffer()
  mkdirSync(path.dirname(kept), { recursive: true })
  writeFileSync(kept, bytes)
  return bytes
}
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let picture = queue.shift(); picture; picture = queue.shift()) {
      const bytes = await encode(picture)
      const hash = hashOf(bytes)
      const thumbhash = preview(picture.name)
      files[picture.name] = thumbhash ? [hash, bytes.length, thumbhash] : [hash, bytes.length]
      write(fileKey(picture.name, hash), bytes)
      if (++done % 200 === 0) console.log(`${done} / ${total} pictures`)
    }
  })
)

// The cover of each story as a JPEG, for the share pictures of the public site (ADR-0134). Its address
// holds the hash of the painted page it is made from, which the index already gives: the
// application's files do not change.
const sources = new Map(pictures.map(({ name, source }) => [name, source]))
const shares = covers.filter(({ page }) => files[page])
const sharesToMake = [...shares]
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let cover = sharesToMake.shift(); cover; cover = sharesToMake.shift()) {
      const { story, page } = cover
      const bytes: Buffer = await sharp(sources.get(page))
        .resize(SHARE.size, SHARE.size, { kernel: 'lanczos3' })
        .jpeg({ quality: SHARE.quality, mozjpeg: true })
        .toBuffer()
      write(`kids/share/${story}.${files[page]![0]}.jpg`, bytes)
    }
  })
)
console.log(`${shares.length} share pictures`)

/** An immutable file of words or numbers, named by its hash. */
const publish = (folder: string, value: unknown) => {
  const text = JSON.stringify(value)
  const hash = hashOf(text)
  write(`kids/${folder}/${hash}.json`, text)
  return { hash, bytes: Buffer.byteLength(text) }
}
// Sorted, so the same pictures always make the same index.
const sorted = Object.fromEntries(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1)))
if (process.argv.includes('--sample')) for (const name of missing) sorted[name] = ['000000000000', 0]
const index = publish('index', buildIndex(catalog, entities, sorted))
const texts = Object.fromEntries(
  KIDS_LANGUAGES.map(language => {
    const blocks = new Map()
    for (const file of readdirSync(path.join(TEXTS, language)).filter(name => name.endsWith('.txt')).sort())
      parseTexts(readFileSync(path.join(TEXTS, language, file), 'utf8'), blocks)
    const books = json<Record<string, string>>(
      path.join(REPOSITORY, `apps/expo/i18n/locales/${language}/translation_book.json`)
    )
    const { titles, pages } = buildTexts(catalog, blocks, language, books)
    return [language, { titles: publish(`titles/${language}`, titles), stories: publish(`stories/${language}`, pages) }]
  })
)
write('kids/catalog.json', JSON.stringify({ format: KIDS_FORMAT, version: KIDS_VERSION, index, texts }))

const weigh = (prefix: string) =>
  Object.entries(sorted).reduce((sum, [name, [, bytes]]) => sum + (name.startsWith(prefix) ? bytes : 0), 0)
const mb = (bytes: number) => (bytes / 1e6).toFixed(1)
console.log(`${total} pictures: pages ${mb(weigh('p/'))} MB, covers ${mb(weigh('t/'))}, portraits ${mb(weigh('v/'))}, path ${mb(weigh('a/') + weigh('b/') + weigh('d/'))}`)
console.log('index', index, 'texts', texts)
