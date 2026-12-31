/**
 * Turns the cards written in `content/<language>.md` into the data the app and the site read
 * (`src/generated/<language>.json`). A label of the app is written `[[its translation key]]`: it is
 * replaced by the words the app shows in that language, so that a card never names a button the
 * reader cannot find.
 *
 *   node scripts/generate.mjs           writes the files
 *   node scripts/generate.mjs --check   fails when a file is out of date
 */
import { readFileSync, writeFileSync } from 'node:fs'

const LANGUAGES = ['fr', 'en', 'es', 'pt', 'de', 'it', 'nl']
const root = new URL('../', import.meta.url)
const locales = new URL('../../../apps/expo/i18n/locales/', import.meta.url)

/** The words behind a key, whether the key is a path (`tabs.new`) or a sentence. */
const readLabel = (translations, key) =>
  typeof translations[key] === 'string'
    ? translations[key]
    : key.split('.').reduce((node, part) => node?.[part], translations)

export const parseGuide = (source, label) => {
  const families = []
  const cards = {}
  let card
  let head = 0
  for (const raw of source.split('\n')) {
    // A label is set apart where the reader is told what to touch, plain in a title.
    const step = /^[-!] /.test(raw)
    const line = raw
      .replace(/\[\[(.+?)\]\]/g, (_, key) => (step ? `**${label(key)}**` : label(key)))
      .trim()
    if (!line) continue
    if (line.startsWith('# ')) {
      const [id, title, summary] = line.slice(2).split(' | ')
      families.push({ id, title, summary })
    } else if (line.startsWith('@ ')) {
      const id = line.slice(2)
      if (cards[id]) throw new Error(`Card written twice: ${id}`)
      card = cards[id] = { title: '', summary: '', steps: [] }
      head = 0
    } else if (line.startsWith('- ')) card.steps.push(line.slice(2))
    else if (line.startsWith('! ')) card.tip = line.slice(2)
    else if (head++ === 0) card.title = line
    else card.summary = line
  }
  return { families, cards }
}

export const buildGuide = language => {
  const translations = JSON.parse(
    readFileSync(new URL(`${language}/translation.json`, locales), 'utf8')
  )
  const guide = parseGuide(readFileSync(new URL(`content/${language}.md`, root), 'utf8'), key => {
    const words = readLabel(translations, key)
    if (typeof words !== 'string' || !words) {
      throw new Error(`content/${language}.md names a label the app does not have: ${key}`)
    }
    return words
  })
  return `${JSON.stringify(guide, null, 2)}\n`
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const check = process.argv.includes('--check')
  for (const language of LANGUAGES) {
    const file = new URL(`src/generated/${language}.json`, root)
    const next = buildGuide(language)
    if (!check) writeFileSync(file, next)
    else if (readFileSync(file, 'utf8') !== next) {
      throw new Error(`${language} is out of date: run yarn workspace @bible-strong/help-guide generate`)
    }
  }
}
