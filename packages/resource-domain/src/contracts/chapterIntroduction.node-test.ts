import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  chapterIntroductionProblem,
  decodeChapterIntroductionDocument,
} from './chapterIntroductionContract'

const document = {
  version: 'chapter-intro-1',
  book: 64,
  chapter: 1,
  language: 'fr',
  bible: 'LSG',
  before: 'Le billet ouvre sur un vœu.',
  movements: [
    { start: 1, title: 'Le vœu', summary: 'L’ancien salue Gaïus.' },
    { start: 9, title: 'Diotrèphe', summary: 'Un responsable refuse les frères.' },
  ],
  notice: [
    { text: 'Le mot vérité.', keyword: null },
    {
      text: 'Le mot témoigner.',
      keyword: {
        code: 'G3140',
        kind: 'verbe',
        word: 'témoigner',
        original: 'μαρτυρέω',
        transliteration: 'martureo',
        gloss: 'rendre témoignage',
      },
    },
  ],
  reflection: 'Qui accueillez-vous ?',
  model: 'anthropic/claude-sonnet-5-5',
  createdAt: '2026-11-29T00:00:00.000Z',
}

describe('chapter introduction contract', () => {
  it('decodes a document and finds nothing wrong with it in its place', () => {
    const decoded = decodeChapterIntroductionDocument(document)
    assert.deepEqual(decoded, document)
    assert.equal(chapterIntroductionProblem(decoded, 64, 1, 'fr'), undefined)
  })

  it('refuses a document outside the assistant’s bounds', () => {
    for (const invalid of [
      { ...document, language: 'de' },
      { ...document, book: 67 },
      { ...document, chapter: 0 },
      { ...document, before: ' ' },
      { ...document, movements: [] },
      { ...document, movements: Array(7).fill(document.movements[0]) },
      { ...document, notice: [] },
      {
        ...document,
        notice: [{ text: 'x', keyword: { ...document.notice[1]!.keyword, code: 'X1' } }],
      },
      { ...document, reflection: undefined },
    ])
      assert.throws(() => decodeChapterIntroductionDocument(invalid))
    assert.equal(
      decodeChapterIntroductionDocument({ ...document, reflection: null }).reflection,
      null
    )
  })

  it('names a document stored under another chapter, book or language', () => {
    const decoded = decodeChapterIntroductionDocument(document)
    for (const [book, chapter, language] of [
      [63, 1, 'fr'],
      [64, 2, 'fr'],
      [64, 1, 'en'],
    ] as const)
      assert.equal(
        chapterIntroductionProblem(decoded, book, chapter, language),
        'CHAPTER_INTRODUCTION_IDENTITY'
      )
  })

  it('names moments that do not move forward through the chapter', () => {
    const [first, second] = document.movements
    for (const movements of [
      [second!, first!],
      [first!, { ...second!, start: first!.start }],
    ]) {
      const decoded = decodeChapterIntroductionDocument({ ...document, movements })
      assert.equal(
        chapterIntroductionProblem(decoded, 64, 1, 'fr'),
        'CHAPTER_INTRODUCTION_MOVEMENT_ORDER'
      )
    }
  })
})
