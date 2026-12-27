#!/usr/bin/env node
// Writes the last word of every address of the children's stories, from their titles
// (`features/kids/kidsAddresses.json`). An address already written never changes, whatever
// becomes of the title: only what has none yet is added. Run from `apps/site` when stories or a
// language are added:
//
//     node scripts/kids-addresses.mjs [--media https://media.bible-strong.app/kids]
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const FILE = fileURLToPath(new URL('../features/kids/kidsAddresses.json', import.meta.url))
const { values } = parseArgs({
  options: { media: { type: 'string', default: 'https://media.bible-strong.app/kids' } },
})

const read = async path => {
  const response = await fetch(`${values.media}/${path}`)
  if (!response.ok) throw new Error(`${path}: ${response.status}`)
  return response.json()
}

/** What a language writes its own way in an address: `David’s harp` is `davids-harp`. */
const SPELLINGS = {
  de: text => text.replace(/[äöü]/giu, letter => `${letter}e`),
  en: text => text.replace(/[’']/gu, ''),
}

/** Lowercase words joined by hyphens. */
const slugOf = (text, language) =>
  (SPELLINGS[language]?.(text) ?? text)
    .replace(/ß/gu, 'ss')
    .replace(/œ/giu, 'oe')
    .replace(/æ/giu, 'ae')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, '-')
    .replace(/^-|-$/gu, '')

const written = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {}
const { index, texts } = await read('catalog.json')
const { people } = await read(`index/${index.hash}.json`)

let added = 0
for (const [language, { titles }] of Object.entries(texts)) {
  const words = await read(`titles/${language}/${titles.hash}.json`)
  const add = (kind, entries) => {
    const kept = ((written[language] ??= {})[kind] ??= {})
    const taken = new Set(Object.values(kept))
    for (const [key, name, detail] of entries) {
      if (kept[key]) continue
      // Two people of one name: the one met first keeps it, the other takes what is said of them.
      const slug = [slugOf(name, language), slugOf(`${name} ${detail}`, language)].find(
        candidate => candidate && !taken.has(candidate)
      )
      if (!slug) throw new Error(`No free address for ${language} ${kind} ${key}`)
      kept[key] = slug
      taken.add(slug)
      added += 1
    }
  }
  add(
    'stories',
    Object.entries(words.stories).map(([id, { t, r }]) => [id, t, r])
  )
  add(
    'series',
    Object.entries(words.series).map(([key, title]) => [key, title, key])
  )
  // In the order of the index: the people met most often first.
  add(
    'people',
    people.map(({ s }) => [s, words.people[s].n, words.people[s].d])
  )
}
writeFileSync(FILE, `${JSON.stringify(written, null, 2)}\n`)
console.log(`${added} addresses added`)
