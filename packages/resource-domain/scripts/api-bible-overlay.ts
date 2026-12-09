// Writes, or checks, the Bible Strong overlay of a Bible read through API.Bible, from the org
// verses API.Bible gives for every row of its text. The rows come from
// `yarn resources:publication:api-bible-source rows` (apps/resource-studio), kept outside the
// repository: they are derived from the licensed text.
//
//   tsx scripts/api-bible-overlay.ts write --rows GNT.rows.json --version GNT --base bs-eng --name "Good News Translation"
//   tsx scripts/api-bible-overlay.ts check --rows GNT.rows.json --version GNT --versification bs-gnt [--base bs-eng]
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  isPsalmTitleVerse,
  lastVerseOfChapter,
  toPivot,
  versificationHasVerse,
  type VerseRef,
  type VersificationId,
} from '../src/versification'
import { VRS_BOOK_CODES } from '../src/versification/vrsParser'

interface Rows {
  rows: Array<{ ref: VerseRef; org: VerseRef[] }>
  /** `book-chapter` → the first number of the chapter's last row. */
  lastRows: Record<string, number>
}

const [command, ...rest] = process.argv.slice(2)
const option = (name: string) => {
  const index = rest.indexOf(name)
  return index === -1 ? undefined : rest[index + 1]
}
const rowsFile = option('--rows')
if (!rowsFile) throw new Error('--rows is required')
const { rows, lastRows } = JSON.parse(await readFile(rowsFile, 'utf8')) as Rows

const key = ({ book, chapter, verse }: VerseRef) => `${book}-${chapter}-${verse}`
const vrs = (ref: VerseRef) => `${VRS_BOOK_CODES[ref.book - 1]} ${ref.chapter}:${ref.verse}`

/** A row's org verses in a numbering, the Psalm title verse 1 takes left out. */
const orgOf = (id: VersificationId, ref: VerseRef) =>
  toPivot(id, ref)
    .verses.filter(verse => !(ref.verse === 1 && isPsalmTitleVerse(verse)))
    .map(key)
    .sort()
    .join(',')
// A verse org does not have (CEV Mark 16:21, the shorter ending, given as org 16:21-22) has no
// equivalent: no line can map to it.
const expectedOf = (org: VerseRef[]) =>
  org
    .filter(verse => versificationHasVerse('org', verse))
    .map(key)
    .sort()
    .join(',')

// API.Bible sometimes gives a row only part of what the base maps it to, the rest going to no
// row at all (GNT 1 Samuel 20:42 is given org 21:1 only, though its text holds org 20:42 too, as
// in every English Bible). Those verses of the base are added back: no verse of org is left
// without a row.
const claimed = new Set(rows.flatMap(row => row.org.map(key)))
const base = (option('--base') ?? 'bs-eng') as VersificationId
// Verses a row's text holds that API.Bible does not give it, read in the text: the GNT opens
// John 8:1 with 7:53 (« Then everyone went home »), and API.Bible gives that row org 8:1 only.
const READ_IN_TEXT: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>> = {
  GNT: { '43-8-1': ['43-7-53'] },
}
const versionId = option('--version')
const wantedOf = (row: Rows['rows'][number]) => {
  const fromApi = [
    ...expectedOf(row.org).split(',').filter(Boolean),
    ...(READ_IN_TEXT[versionId ?? '']?.[key(row.ref)] ?? []),
  ]
  if (fromApi.length === 0) return ''
  const fromBase = orgOf(base, row.ref).split(',').filter(Boolean)
  const added = fromBase.filter(verse => !claimed.has(verse))
  return [...new Set([...fromApi, ...added])].sort().join(',')
}
const refOf = (value: string): VerseRef => {
  const [book, chapter, verse] = value.split('-').map(Number) as [number, number, number]
  return { book, chapter, verse }
}

if (command === 'check') {
  const id = option('--versification') as VersificationId
  const problems = rows.filter(row => orgOf(id, row.ref) !== wantedOf(row))
  for (const row of problems.slice(0, 40))
    console.log(`${vrs(row.ref)}: API ${wantedOf(row)} / ${id} ${orgOf(id, row.ref)}`)
  const chapters = Object.entries(lastRows).filter(([chapter, last]) => {
    const [book, number] = chapter.split('-').map(Number) as [number, number]
    return lastVerseOfChapter(id, book, number) !== last
  })
  for (const [chapter, last] of chapters.slice(0, 20))
    console.log(`chapter ${chapter}: last row ${last}, ${id} ${lastVerseOfChapter(id, ...(chapter.split('-').map(Number) as [number, number]))}`)
  console.log(`${problems.length} rows and ${chapters.length} chapters differ from API.Bible`)
  if (problems.length + chapters.length > 0) process.exitCode = 1
} else if (command === 'write') {
  if (!versionId) throw new Error('--version is required')
  const chapterLines = new Map<number, string[]>()
  for (const [chapter, last] of Object.entries(lastRows)) {
    const [book, number] = chapter.split('-').map(Number) as [number, number]
    if (lastVerseOfChapter(base, book, number) !== last)
      chapterLines.set(book, [...(chapterLines.get(book) ?? []), `${number}:${last}`])
  }
  const mappings: string[] = []
  for (const row of rows) {
    const wanted = wantedOf(row)
    if (orgOf(base, row.ref) === wanted) continue
    if (!wanted) {
      mappings.push(`${vrs(row.ref)} =`)
      continue
    }
    // One line per run of consecutive org verses of one chapter.
    const sorted = wanted.split(',').map(refOf).sort(
      (left, right) =>
        left.book - right.book || left.chapter - right.chapter || left.verse - right.verse
    )
    let start = sorted[0]!
    let end = sorted[0]!
    const flush = () =>
      mappings.push(`${vrs(row.ref)} = ${vrs(start)}${end.verse !== start.verse ? `-${end.verse}` : ''}`)
    for (const next of sorted.slice(1)) {
      if (next.book === end.book && next.chapter === end.chapter && next.verse === end.verse + 1) {
        end = next
        continue
      }
      flush()
      start = next
      end = next
    }
    flush()
  }
  const target = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    `../src/versification/bible-strong/bs-${versionId.toLowerCase()}.vrs`
  )
  const lines = [
    `# Versification "Bible Strong ${versionId}": an overlay on ${base}, for the ${option('--name') ?? versionId}.`,
    '#',
    '# Written by scripts/api-bible-overlay.ts from the org verses API.Bible gives for every row of',
    '# the text (rows from `yarn resources:publication:api-bible-source rows`). A row standing for',
    '# several verses maps to all of them, stored on its first number; the numbers that follow have',
    '# no row. Where such a row ends its chapter, the chapter ends there too. Verses the text leaves',
    '# out keep their number.',
    '#',
    ...[...chapterLines].map(([book, list]) => `${VRS_BOOK_CODES[book - 1]} ${list.join(' ')}`),
    '#',
    ...mappings,
  ]
  await writeFile(target, `${lines.join('\n')}\n`)
  console.log(`${chapterLines.size} books with chapter lines, ${mappings.length} mapping lines → ${target}`)
} else throw new Error('usage: api-bible-overlay.ts write|check --rows file …')
