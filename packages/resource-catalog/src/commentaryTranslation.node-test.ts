import assert from 'node:assert/strict'
import test from 'node:test'

import { COMMENTARY_CATALOG } from './commentaryCatalog'
import { canTranslateCommentary } from './commentaryTranslation'

test('a work whose rights are reserved is not translated', () => {
  const kept = COMMENTARY_CATALOG.filter(
    entry => !canTranslateCommentary(entry, entry.languages[0], 'de')
  )
  assert.deepEqual(
    kept.map(entry => entry.id),
    ['mhy-fr', 'king-comments', 'bible-annotee', 'sdabc', 'egw-writings']
  )
})

test('a licence against adaptations or uses for money is not free', () => {
  const allowed = (rights: string) =>
    canTranslateCommentary({ rights, languages: ['en'] }, 'en', 'de')
  assert.ok(allowed('Somebody · CC BY-SA 4.0'))
  assert.ok(allowed('CC0 1.0'))
  assert.ok(!allowed('Somebody · CC BY-NC 4.0'))
  assert.ok(!allowed('Somebody · CC BY-ND 4.0'))
  assert.ok(!allowed('© Somebody'))
})

test('a language that has an edition of the work keeps it', () => {
  const entry = { rights: 'Domaine public', languages: ['en', 'fr'] as const }
  assert.ok(!canTranslateCommentary(entry, 'en', 'fr'))
  assert.ok(!canTranslateCommentary(entry, 'en', 'en'))
  assert.ok(!canTranslateCommentary(entry, 'en', 'ja'))
  assert.ok(canTranslateCommentary(entry, 'en', 'it'))
  assert.ok(!canTranslateCommentary({ ...entry, languages: ['en'] }, 'fr', 'it'))
})
