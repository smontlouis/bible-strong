import { userItemAction, type UserItemOpenSource } from '../openUserItem'

jest.mock('~helpers/bibleBookCatalog', () => ({
  getBook: (number: number) => ({ Numero: number }),
}))

const source = {
  notes: { n1: { title: 'Grâce', description: '' } },
  studies: { s1: { id: 's1', title: 'Romains' } },
  links: { l1: { url: 'https://example.com' } },
  wordAnnotations: {},
  bookmarks: { b1: { id: 'b1', book: 43, chapter: 3, verse: 16, version: 'LSG' } },
} as unknown as UserItemOpenSource

describe('userItemAction', () => {
  it('opens each kind of item on its own page', () => {
    expect(userItemAction('note:n1', source)).toEqual({ type: 'note', noteId: 'n1' })
    expect(userItemAction('study:s1', source)).toEqual({
      type: 'route',
      pathname: '/edit-study',
      params: { studyId: 's1' },
    })
    expect(userItemAction('externalLink:l1', source)).toEqual({
      type: 'route',
      pathname: '/link',
      params: { linkId: 'l1' },
    })
    expect(userItemAction('highlight:43-3-16/43-3-17', source)).toMatchObject({
      type: 'route',
      pathname: '/bible-view',
      params: { chapter: '3', verse: '16' },
    })
    expect(userItemAction('bookmark:b1', source)).toMatchObject({
      type: 'route',
      pathname: '/bible-view',
      params: { chapter: '3', verse: '16', version: 'LSG' },
    })
  })

  it('says an item deleted since it was cited no longer exists', () => {
    const missing = { type: 'toast', messageKey: 'assistant.personal.missing' }
    expect(userItemAction('note:gone', source)).toEqual(missing)
    expect(userItemAction('study:gone', source)).toEqual(missing)
    expect(userItemAction('bookmark:gone', source)).toEqual(missing)
    expect(userItemAction('strong:G25', source)).toEqual({ type: 'none' })
  })
})
