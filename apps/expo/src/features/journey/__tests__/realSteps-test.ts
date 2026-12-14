import { readFamily } from '../steps'
import { addDays } from '../streak'
import { computeRealJourney, lampForReminder } from '../journey'
import { newlyReachedSteps } from '../realSteps'

jest.mock('~i18n', () => ({ t: (key: string) => key }))

const TODAY = '2026-12-12'
const at = (date: string) => new Date(`${date}T12:00:00`).getTime()

const highlights = Object.fromEntries(
  Array.from({ length: 12 }, (_, index) => [
    `43-3-${index + 1}`,
    { color: 'color1', date: at(`2026-0${(index % 9) + 1}-10`) },
  ])
)

const sources = {
  highlights,
  notes: { n1: { title: 'Grâce', description: '', date: at('2025-05-01') } },
  noteVerse: (id: string) => (id === 'n1' ? '45-8-28' : undefined),
  studies: {
    s1: {
      id: 's1',
      title: 'Le Psaume 23',
      created_at: at('2024-01-09'),
      modified_at: 0,
      content: null,
      user: { displayName: '', id: '', photoUrl: '' },
    },
  },
  cards: { 'abraham:called': at('2026-11-02') },
}

const docs = [
  {
    days: { '2026-12-10': { meditation: true as const }, '2026-12-11': { read: true as const } },
    chapters: { '43-1': { '2026-12-11': true as const } },
    words: { G3056: '2026-12-01' },
  },
]

describe('the real Étapes', () => {
  it('counts each family from what the app keeps', () => {
    const { families } = computeRealJourney(TODAY, docs, sources)
    const of = (id: string) => families.find(family => family.id === id)!
    expect(of('read').count).toBe(1)
    // Twelve highlights: levels 1 and 10, the tenth one dated.
    expect(of('keep').reached.map(tier => tier.threshold)).toEqual([10, 1])
    expect(of('keep').next).toBe(25)
    expect(of('annotate').reached[0].item).toEqual({
      kind: 'note',
      book: 45,
      chapter: 8,
      verse: 28,
    })
    expect(of('build').reached[0].target).toEqual({ kind: 'study', id: 's1' })
    expect(of('deepen').reached[0].target).toEqual({ kind: 'strong', book: 40, reference: 'G3056' })
    expect(of('meditate').count).toBe(1)
    expect(of('meet').reached[0].item).toEqual({ kind: 'card', name: 'Abraham' })
  })

  it('names a card as the catalog does, or by its character without it', () => {
    const card = { 'Samuel@1Sa.1.20 Heb~enfant': at('2026-11-20') }
    const meet = (extra: object) =>
      computeRealJourney(TODAY, docs, { ...sources, cards: card, ...extra }).families.find(
        family => family.id === 'meet'
      )!.reached[0].item
    expect(meet({})).toEqual({ kind: 'card', name: 'Samuel' })
    expect(meet({ cardLabel: () => 'Samuel · L’enfant consacré' })).toEqual({
      kind: 'card',
      name: 'Samuel · L’enfant consacré',
    })
  })

  it('keeps a level once its highlights are deleted', () => {
    const kept = [{ ...docs[0], steps: { 'keep:10': '2026-09-10', 'keep:1': '2026-01-10' } }]
    const { families } = computeRealJourney(TODAY, kept, { ...sources, highlights: {} })
    const keep = families.find(family => family.id === 'keep')!
    expect(keep.count).toBe(0)
    expect(keep.reached.map(tier => tier.threshold)).toEqual([10, 1])
    expect(keep.reached[0].item).toEqual({ kind: 'kept' })
    expect(keep.next).toBe(25)
  })

  it('names the levels the journal does not keep yet, once', () => {
    const journey = computeRealJourney(TODAY, docs, sources)
    const keys = newlyReachedSteps(journey.families, docs).map(step => step.key)
    expect(keys).toContain('keep:10')
    expect(keys).toContain('read:1')
    const kept = [{ ...docs[0], steps: Object.fromEntries(keys.map(key => [key, TODAY])) }]
    expect(newlyReachedSteps(journey.families, kept)).toEqual([])
  })
})

describe('the lamp of the reminder', () => {
  it('waits while today is not read, and holds once it is', () => {
    expect(lampForReminder(docs, TODAY)).toEqual({ held: false, waiting: true, catchUp: 0 })
    const read = [
      { ...docs[0], chapters: { ...docs[0].chapters, '43-2': { [TODAY]: true as const } } },
    ]
    expect(lampForReminder(read, TODAY)).toEqual({ held: true, waiting: false, catchUp: 0 })
  })

  it('keeps the reminder of a lit lamp that still owes a missed day', () => {
    const owing = [
      {
        days: {},
        chapters: {
          '43-1': { [addDays(TODAY, -2)]: true as const },
          '43-2': { [TODAY]: true as const },
        },
      },
    ]
    expect(lampForReminder(owing, TODAY)).toEqual({ held: false, waiting: false, catchUp: 1 })
  })
})

describe('the Read badge', () => {
  it('counts only the chapters of the 66 books', () => {
    const family = readFamily({
      '1-1': { first: TODAY, last: TODAY, count: 1 },
      '67-1': { first: TODAY, last: TODAY, count: 1 },
    })
    expect(family.count).toBe(1)
  })
})
