import type { UserItem } from '~features/userItems/userItems'
import {
  createPersonalSession,
  PERSONAL_CONTEXT_LIMITS,
  personalPassageOf,
} from '../personalContext'

jest.mock('~i18n', () => ({ __esModule: true, default: { t: (key: string) => key } }))

const item = (overrides: Partial<UserItem> & Pick<UserItem, 'key' | 'kind'>): UserItem => ({
  verseKeys: [],
  title: '',
  text: '',
  tags: [],
  date: 0,
  ...overrides,
})

const items: UserItem[] = [
  item({
    key: 'note:43-3-16',
    kind: 'note',
    verseKeys: ['43-3-16'],
    title: 'Le don du Fils',
    text: 'La grâce\n\n\nprécède la foi.\u0007',
    tags: ['Grâce'],
    date: Date.UTC(2026, 2, 3),
  }),
  item({
    key: 'highlight:43-3-16/43-3-17',
    kind: 'highlight',
    verseKeys: ['43-3-16', '43-3-17'],
    title: 'Promesse',
    color: { id: 'color1', name: 'Promesse' },
    date: Date.UTC(2026, 0, 1),
  }),
  item({
    key: 'study:s1',
    kind: 'study',
    title: 'La grâce dans Romains',
    text: 'Romains 5 montre que la grâce abonde.',
    date: Date.UTC(2025, 10, 2),
  }),
  item({ key: 'note:other', kind: 'note', title: 'Courses', text: 'Pain, lait' }),
]

describe('createPersonalSession', () => {
  it('lists the open passage by title, then reads and finds the full items with the same ids', () => {
    const session = createPersonalSession({ items, passage: { verseKeys: ['43-3-16'] } })
    expect(session.listing).toBe(
      [
        'Sur le passage ouvert (titres seulement)',
        '',
        '[p1] Note · Jean 3:16 · 2026-03-03 · tags : Grâce',
        'Titre : Le don du Fils',
        '[p2] Surlignage · Jean 3:16-17 · 2026-01-01 · couleur « Promesse »',
      ].join('\n')
    )
    expect(session.search({ ids: ['p1'] })).toBe(
      [
        '[p1] Note · Jean 3:16 · 2026-03-03 · tags : Grâce',
        'Titre : Le don du Fils',
        'La grâce\nprécède la foi.',
      ].join('\n')
    )
    // The note already numbered keeps p1; the study found by the words gets the next id.
    expect(session.search({ query: 'grâce Romains' })).toBe(
      [
        '[p3] Étude · 2025-11-02\nTitre : La grâce dans Romains\nRomains 5 montre que la grâce abonde.',
        '[p1] Note · Jean 3:16 · 2026-03-03 · tags : Grâce\nTitre : Le don du Fils\nLa grâce\nprécède la foi.',
      ].join('\n\n')
    )
    expect(session.refs()).toEqual([
      { id: 'p1', key: 'note:43-3-16' },
      { id: 'p2', key: 'highlight:43-3-16/43-3-17' },
      { id: 'p3', key: 'study:s1' },
    ])
    expect(session.search({ query: 'Melchisédek', ids: ['p9'] })).toBe('')
  })

  it('has no listing off the reader’s passages, and says when the account is still loading', () => {
    expect(createPersonalSession({ items, passage: { verseKeys: ['1-1-1'] } }).listing).toBeNull()
    const loading = createPersonalSession({ items, syncComplete: false })
    expect(loading.search({ query: 'Melchisédek' })).toMatch(/se chargent encore/)
  })

  it('cuts a long text and stops before a result runs over', () => {
    const long = Array.from({ length: 10 }, (_, index) =>
      item({ key: `note:${index}`, kind: 'note', title: 'grâce', text: 'x'.repeat(2000) })
    )
    const result = createPersonalSession({ items: long }).search({ query: 'grâce' })
    expect(result.length).toBeLessThanOrEqual(PERSONAL_CONTEXT_LIMITS.totalChars)
    expect(result).toContain(`${'x'.repeat(PERSONAL_CONTEXT_LIMITS.itemChars - 1)}…`)
    expect(result.match(/^\[p\d+\]/gm)).toHaveLength(4)
  })
})

describe('personalPassageOf', () => {
  const context = (activeContext: Record<string, unknown>) =>
    ({ key: 'k', label: 'l', detail: 'd', kind: 'passage', activeContext }) as never

  it('takes the verses a context names, else its whole chapter', () => {
    expect(
      personalPassageOf(
        context({ kind: 'passage', book: 43, chapter: 3, startVerse: 16, endVerse: 17 })
      )
    ).toEqual({
      verseKeys: ['43-3-16', '43-3-17'],
    })
    expect(
      personalPassageOf(context({ kind: 'word', book: 43, chapter: 3, startVerse: 16 }))
    ).toEqual({
      verseKeys: ['43-3-16'],
    })
    expect(personalPassageOf(context({ kind: 'passage', book: 43, chapter: 3 }))).toEqual({
      chapterKeys: ['43-3'],
    })
  })

  it('has no passage without a chapter', () => {
    expect(personalPassageOf(context({ kind: 'passage', book: 43 }))).toEqual({})
    expect(personalPassageOf(context({ kind: 'dictionary' }))).toEqual({})
    expect(personalPassageOf(null)).toEqual({})
  })
})
