// The real i18n setup loads native polyfills: book names come from the catalogue as they are.
jest.mock('~i18n', () => ({
  __esModule: true,
  default: { language: 'fr', t: (key: string) => key },
  getLanguage: () => 'fr',
}))

import {
  MAX_PASSAGE_TEXT_VERSES,
  passageFromReference,
  withPassageText,
} from '../experiencePassage'

it('reads the passage a reader names, or none', () => {
  expect(passageFromReference('Romains 8:28', 'fr')).toEqual({
    book: 45,
    chapter: 8,
    startVerse: 28,
    endVerse: 28,
  })
  expect(passageFromReference('Les jours de Genèse 1', 'fr')).toMatchObject({
    book: 1,
    chapter: 1,
    startVerse: 1,
  })
  expect(passageFromReference('John 15:5', 'en')).toEqual({
    book: 43,
    chapter: 15,
    startVerse: 5,
    endVerse: 5,
  })
  expect(passageFromReference('La fatigue', 'fr')).toBeNull()
})

it('adds the text in the version asked, the first verses of a long passage only', async () => {
  const load = jest.fn(async (_version: string, keys: string[]) =>
    Object.fromEntries(keys.map(key => [key, `v${key.split('-')[2]}`]))
  )
  const verse = await withPassageText(
    { book: 45, chapter: 8, startVerse: 28, endVerse: 28 },
    'LSG',
    load,
    'fr'
  )
  expect(verse).toEqual({
    book: 45,
    chapter: 8,
    startVerse: 28,
    endVerse: 28,
    reference: 'Romains 8:28',
    version: 'LSG',
    text: 'v28',
  })
  const chapter = await withPassageText(
    { book: 42, chapter: 15, startVerse: 1, endVerse: 32 },
    'LSG',
    load,
    'fr'
  )
  expect(load).toHaveBeenLastCalledWith('LSG', expect.any(Array))
  expect(load.mock.calls.at(-1)?.[1]).toHaveLength(MAX_PASSAGE_TEXT_VERSES)
  expect(chapter.text?.endsWith('v12 […]')).toBe(true)
})

it('keeps the reference alone when the text cannot be read', async () => {
  const passage = await withPassageText(
    { book: 19, chapter: 23, startVerse: 1, endVerse: 1 },
    'LSG',
    async () => {
      throw new Error('offline')
    },
    'fr'
  )
  expect(passage).toEqual({
    book: 19,
    chapter: 23,
    startVerse: 1,
    endVerse: 1,
    reference: 'Psaumes 23:1',
  })
})
