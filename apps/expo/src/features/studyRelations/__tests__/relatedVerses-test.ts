import type { RelationsObj } from '../domain'
import { getRelatedVerses } from '../relatedVerses'

it('gives the verses related to a Study or a note, whichever end they are at', () => {
  const verse = (key: string, version?: string) => ({ type: 'verse', verseKeys: [key], version })
  const study = { type: 'study', studyId: 's' }
  const note = { type: 'note', noteId: 'n' }
  const relations = {
    a: { type: 'references', endpoints: [study, verse('43-6-5', 'KJV')] },
    b: { type: 'references', endpoints: [verse('43-6-9'), study] },
    c: { type: 'references', endpoints: [note, verse('1-1-1')] },
    d: { type: 'references', endpoints: [study, note] },
  } as unknown as RelationsObj

  expect([...getRelatedVerses(relations, 'study')]).toEqual([
    ['s', [{ verseKeys: ['43-6-5'], version: 'KJV' }, { verseKeys: ['43-6-9'] }]],
  ])
  expect([...getRelatedVerses(relations, 'note')]).toEqual([['n', [{ verseKeys: ['1-1-1'] }]]])
})
