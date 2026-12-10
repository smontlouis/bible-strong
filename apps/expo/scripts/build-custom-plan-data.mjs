#!/usr/bin/env node
// Builds src/features/plans/customPlan/customPlanData.json, the table the plan generator cuts
// with: the number of words of each verse, and where each section (pericope) starts.
//
// Usage: node scripts/build-custom-plan-data.mjs <sources folder>
//
// The folder holds the Bible files the Resource studio caches
// (apps/resource-studio/outputs/bible-sources/cache, see `fetchCached`), renamed:
//   bible-lsg.json        Segond 1910, { verses: { book: { chapter: { verse: { text } } } } }
//   lsg-pericope.json     its section headings, { book: { chapter: { verse: heading } } }
//   bcc1923.json          Crampon 1923, { book: { chapter: { verse: text } } }
//   bcc1923-pericope.json its section headings
//
// Books 1 to 66 come from Segond 1910, the deuterocanonical books (67 to 73) from Crampon 1923.
// Their verse numbering is the one the plans use. Every language reads the same table: a plan is
// cut the same way in French and in English, and only its minutes change.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const source = process.argv[2]
if (!source) {
  console.error('Usage: node scripts/build-custom-plan-data.mjs <sources folder>')
  process.exit(1)
}
const read = name => JSON.parse(readFileSync(join(source, name), 'utf8'))

const TAG = /<[^>]+>/g
const WORD = /[\p{L}\p{N}]/u
const countWords = text =>
  String(text ?? '')
    .replace(TAG, ' ')
    .split(/\s+/)
    .filter(token => WORD.test(token)).length

/** "12,8,20;15,9" : the verses of each chapter, chapters split by ";". */
const packBook = (chapters, textOf) =>
  Object.keys(chapters)
    .map(Number)
    .sort((a, b) => a - b)
    .map(chapter => {
      const verses = chapters[chapter]
      const last = Math.max(0, ...Object.keys(verses).map(Number))
      return Array.from({ length: last }, (_, index) => countWords(textOf(verses[index + 1])))
    })
    .map(counts => counts.join(','))
    .join(';')

/** "1.1 1.18 2.4" : the chapter and verse where each section starts. */
const packHeadings = chapters =>
  Object.entries(chapters)
    .flatMap(([chapter, verses]) =>
      Object.entries(verses)
        .filter(([, heading]) => heading)
        .map(([verse]) => [Number(chapter), Number(verse)])
    )
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
    .map(([chapter, verse]) => `${chapter}.${verse}`)
    .join(' ')

const lsg = read('bible-lsg.json').verses
const crampon = read('bcc1923.json')
const lsgHeadings = read('lsg-pericope.json')
const cramponHeadings = read('bcc1923-pericope.json')

const words = {}
const sections = {}
for (let book = 1; book <= 73; book += 1) {
  const deutero = book >= 67
  const chapters = deutero ? crampon[book] : lsg[book]
  if (!chapters) throw new Error(`Book ${book} is missing`)
  words[book] = packBook(chapters, verse => (deutero ? verse : verse?.text))
  const headings = (deutero ? cramponHeadings : lsgHeadings)[book]
  if (headings) sections[book] = packHeadings(headings)
}

const output = new URL('../src/features/plans/customPlan/customPlanData.json', import.meta.url)
writeFileSync(output, `${JSON.stringify({ words, sections }, null, 2)}\n`)
const total = Object.values(words)
  .flatMap(book => book.split(/[;,]/))
  .reduce((sum, count) => sum + Number(count || 0), 0)
console.log(`Wrote ${output.pathname}: ${total} words`)
