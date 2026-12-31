import type { Study } from '~redux/modules/user'
import { getStudyVerses } from '../studyVerses'

const content = (...ops: object[]) => ({ ops }) as unknown as Study['content']

describe('getStudyVerses', () => {
  it('reads the verses quoted, named in a line, and put as cards', () => {
    expect(
      getStudyVerses(
        content(
          { insert: 'Texte\n' },
          { insert: { 'block-verse': { title: 'Jean 6:1', verses: ['43-6-1'], version: 'LSG' } } },
          { insert: 'Jean 3:16', attributes: { 'inline-verse': { verses: ['43-3-16'] } } },
          {
            insert: {
              'block-entity': { endpoint: { type: 'verse', verseKeys: ['1-1-1', '1-1-2'] } },
            },
          },
          { insert: { 'block-entity': { endpoint: { type: 'note', noteId: 'n' } } } }
        )
      )
    ).toEqual([
      { verseKeys: ['43-6-1'], version: 'LSG' },
      { verseKeys: ['43-3-16'] },
      { verseKeys: ['1-1-1', '1-1-2'] },
    ])
  })

  it('finds none in an empty Study', () => {
    expect(getStudyVerses(null)).toEqual([])
    expect(getStudyVerses(content({ insert: '\n' }))).toEqual([])
  })
})
