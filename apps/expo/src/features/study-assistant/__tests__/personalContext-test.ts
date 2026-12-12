import type { UserItem } from '~features/userItems/userItems'
import {
  buildPersonalContext,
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

describe('buildPersonalContext', () => {
  it('puts the open passage first, then what the question finds, numbered in that order', () => {
    const context = buildPersonalContext({
      items,
      passage: { verseKeys: ['43-3-16'] },
      question: 'Que dit Romains sur la grâce ?',
    })
    expect(context?.refs).toEqual([
      { id: 'p1', key: 'note:43-3-16' },
      { id: 'p2', key: 'highlight:43-3-16/43-3-17' },
      { id: 'p3', key: 'study:s1' },
    ])
    expect(context?.truncated).toBe(false)
    expect(context?.text).toBe(
      [
        'Sur le passage ouvert',
        '',
        '[p1] Note · Jean 3:16 · 2026-03-03 · tags : Grâce',
        'Titre : Le don du Fils',
        'La grâce\nprécède la foi.',
        '',
        '[p2] Surlignage · Jean 3:16-17 · 2026-01-01 · couleur « Promesse »',
        '',
        'Trouvé ailleurs pour cette question',
        '',
        '[p3] Étude · 2025-11-02',
        'Titre : La grâce dans Romains',
        'Romains 5 montre que la grâce abonde.',
      ].join('\n')
    )
  })

  it('returns nothing when nothing touches the passage or the question', () => {
    expect(
      buildPersonalContext({
        items,
        passage: { verseKeys: ['1-1-1'] },
        question: 'Qui est Melchisédek ?',
      })
    ).toBeNull()
  })

  it('cuts a long text and stops before the whole block runs over', () => {
    const long = Array.from({ length: 10 }, (_, index) =>
      item({
        key: `note:${index}`,
        kind: 'note',
        verseKeys: ['43-3-16'],
        text: 'x'.repeat(2000),
      })
    )
    const context = buildPersonalContext({
      items: long,
      passage: { verseKeys: ['43-3-16'] },
      question: '',
    })
    expect(context?.truncated).toBe(true)
    expect(context?.text.length).toBeLessThanOrEqual(PERSONAL_CONTEXT_LIMITS.totalChars)
    expect(context?.refs).toHaveLength(3)
    expect(context?.text).toContain(`${'x'.repeat(PERSONAL_CONTEXT_LIMITS.itemChars - 1)}…`)
  })

  it('says when the account is still loading', () => {
    const context = buildPersonalContext({
      items,
      passage: { verseKeys: ['43-3-16'] },
      question: '',
      syncComplete: false,
    })
    expect(context?.text).toMatch(/se chargent encore/)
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
