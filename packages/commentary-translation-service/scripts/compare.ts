/**
 * Translates a few sections with several models and writes them side by side, with what they cost:
 * `yarn workspace @bible-strong/commentary-translation-service compare [language] [folder]`.
 * It asks the real models: about 15 cents for the sections below.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { isCommentaryTranslationLanguage } from '@bible-strong/resource-catalog/commentary-translation'
import { buildCommentaryResourceSections } from '@bible-strong/resource-domain/contracts/commentarySections'

import { askedBy } from '../src/address'
import { gateway, translateWith } from '../src/claude'
import { translateSection } from '../src/making'

/** Dollars for a million tokens, read and written (December 2026). */
const MODELS = {
  'anthropic/claude-sonnet-5.6': [2, 10],
  'anthropic/claude-haiku-5.5': [0.1, 0.5],
} as const
/** One of each kind: full of Greek, old English, a dense argument, a run without paragraphs. */
const SECTIONS = ['rwp/43/1/1-1', 'wesley/45/8/1-1', 'calvin/43/3/1-1', 'mhcc/19/23/1-6']

const [language = 'fr', folder = 'comparison'] = process.argv.slice(2)
if (!isCommentaryTranslationLanguage(language)) throw new Error(`Unknown language: ${language}`)
const key = process.env.AI_GATEWAY_API_KEY
if (!key) throw new Error('AI_GATEWAY_API_KEY is missing')
const client = gateway(key)
let page = `<!doctype html><html lang="${language}"><meta charset="utf-8"><title>Comparison</title><style>
body{font:16px/1.55 system-ui;margin:24px}
section{display:grid;grid-template-columns:repeat(3,1fr);gap:28px;border-top:1px solid #ccc;padding:16px 0}
h2{grid-column:1/-1;margin:0}</style>`

for (const one of SECTIONS) {
  const [work, ...rest] = one.split('/')
  const asked = askedBy(`/v1/${language}/${work}/en/${rest.join('/')}`)
  if (!asked) throw new Error(`${one} is not translated into ${language}`)
  const { entry, book, chapter } = asked
  const response = await fetch(
    `https://api.bible-strong.app/v1/commentaries/${work}/en/chapters/${book}/${chapter}`
  )
  if (!response.ok) throw new Error(`The Resource API answered ${response.status}`)
  const { serializedComments } = (await response.json()) as { serializedComments: string }
  const sections = buildCommentaryResourceSections({
    entry,
    language: 'en',
    book,
    chapter,
    comments: JSON.parse(serializedComments) as Record<string, string>,
  })
  const original = (sections.find(({ id }) => id === asked.sectionId) ?? sections[0]).content
  page += `<section><h2>${entry.title}, ${rest.join(' ')}</h2><div><b>Original</b><br>${original}</div>`
  for (const [model, [read, written]] of Object.entries(MODELS)) {
    const translate = translateWith(client, model)
    const since = Date.now()
    let dollars = 0
    let requests = 0
    const answered = new Set<string>()
    const made = await translateSection({
      content: original,
      source: 'en',
      target: language,
      work: `“${entry.title}”, by ${entry.author}`,
      model,
      translate: async request => {
        const answer = await translate(request)
        requests += 1
        answered.add(answer.model)
        dollars += (answer.usage.input_tokens * read + answer.usage.output_tokens * written) / 1e6
        return answer
      },
      allow: async () => true,
      tries: { get: async () => undefined, put: async () => undefined },
      batches: { get: async () => undefined, put: async () => undefined },
    }).catch((error: unknown) => `failed: ${String(error)}`)
    const seconds = ((Date.now() - since) / 1000).toFixed(1)
    const told = `${model}: ${seconds} s, ${requests} requests, $${dollars.toFixed(4)} (${[...answered].join(', ')})`
    console.log(`${asked.sectionId}, ${original.length} characters. ${told}`)
    page += `<div><b>${told}</b><br>${typeof made === 'string' ? made : made.content}</div>`
  }
  page += '</section>'
}

await mkdir(folder, { recursive: true })
const file = join(folder, `${language}.html`)
await writeFile(file, page)
console.log(file)
