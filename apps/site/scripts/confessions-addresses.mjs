#!/usr/bin/env node
// Writes the last word of every address of « Une foi, des traditions », from the titles of the
// doctrines and the names of the traditions (`features/confessions/confessionsAddresses.json`).
// An address already written never changes, whatever becomes of the title: only what has none yet
// is added. Run from `apps/site` when a doctrine, a tradition or a language is added:
//
//     node scripts/confessions-addresses.mjs [--media https://media.bible-strong.app/confessions]
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { slugOf } from './addressWords.mjs'

const FILE = fileURLToPath(
  new URL('../features/confessions/confessionsAddresses.json', import.meta.url)
)
const { values } = parseArgs({
  options: { media: { type: 'string', default: 'https://media.bible-strong.app/confessions' } },
})

const read = async path => {
  const response = await fetch(`${values.media}/${path}`)
  if (!response.ok) throw new Error(`${path}: ${response.status}`)
  return response.json()
}

const written = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {}
const { languages } = await read('catalog.json')

// The addresses of the section itself, beside those of the traditions.
const RESERVED = ['compare', 'doctrines']

let added = 0
for (const [language, { hash }] of Object.entries(languages)) {
  const content = await read(`${language}/${hash}.json`)
  const add = (kind, entries) => {
    const kept = ((written[language] ??= {})[kind] ??= {})
    const taken = new Set([...Object.values(kept), ...RESERVED])
    for (const [id, name] of entries) {
      if (kept[id]) continue
      const slug = slugOf(name, language)
      if (!slug || taken.has(slug)) throw new Error(`No free address for ${language} ${kind} ${id}`)
      kept[id] = slug
      taken.add(slug)
      added += 1
    }
  }
  add(
    'doctrines',
    content.doctrines.map(({ id, title }) => [id, title])
  )
  add(
    'traditions',
    content.traditions.map(({ id, name }) => [id, name])
  )
}
writeFileSync(FILE, `${JSON.stringify(written, null, 2)}\n`)
console.log(`${added} addresses added`)
