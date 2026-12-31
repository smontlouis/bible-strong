import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
// @ts-expect-error a plain script, without types
import { buildGuide } from '../scripts/generate.mjs'
import {
  HELP_CARDS,
  HELP_FAMILY_IDS,
  HELP_LANGUAGES,
  helpLanguageOf,
  loadHelpGuide,
  searchHelpGuide,
} from './index'

const ids = HELP_CARDS.map(card => card.id)

test('every card is related to cards that exist, never to itself', () => {
  assert.equal(new Set(ids).size, ids.length)
  for (const card of HELP_CARDS) {
    assert.ok(card.related.length > 0, card.id)
    for (const id of card.related) assert.ok(ids.includes(id) && id !== card.id, `${card.id} > ${id}`)
  }
})

for (const language of HELP_LANGUAGES) {
  test(`${language}: the words are up to date and complete`, async () => {
    const file = new URL(`./generated/${language}.json`, import.meta.url)
    assert.equal(readFileSync(file, 'utf8'), buildGuide(language), 'run the generate script')
    const text = JSON.parse(readFileSync(file, 'utf8'))
    assert.deepEqual(Object.keys(text.cards).sort(), [...ids].sort())
    assert.deepEqual(
      text.families.map((family: { id: string }) => family.id),
      [...HELP_FAMILY_IDS]
    )
    const french = JSON.parse(
      readFileSync(new URL('./generated/fr.json', import.meta.url), 'utf8')
    ).cards
    for (const [id, card] of Object.entries<(typeof french)[string]>(text.cards)) {
      assert.ok(card.title && card.summary, id)
      assert.equal(card.steps.length, french[id].steps.length, `${id}: steps`)
      assert.equal(Boolean(card.tip), Boolean(french[id].tip), `${id}: tip`)
      assert.ok(!/\[\[|\]\]/.test(JSON.stringify(card)), id)
    }
  })
}

test('a question finds its card', async () => {
  const fr = await loadHelpGuide('fr')
  const first = (query: string) => searchHelpGuide(fr, query)[0]?.id
  assert.equal(first('Comment surligner un verset ?'), 'highlight')
  assert.equal(first('etiquettes'), 'tags')
  assert.equal(first('minuteur'), 'player-options')
  assert.ok(searchHelpGuide(fr, 'connexion').some(card => card.id === 'offline'))
  assert.equal(first('marque-page'), 'bookmarks')
  assert.deepEqual(searchHelpGuide(fr, 'zzz'), [])
  assert.deepEqual(searchHelpGuide(fr, '  '), [])
})

test('an interface language without a guide reads English', () => {
  assert.equal(helpLanguageOf('pt-BR'), 'pt')
  assert.equal(helpLanguageOf('sv'), 'en')
})
