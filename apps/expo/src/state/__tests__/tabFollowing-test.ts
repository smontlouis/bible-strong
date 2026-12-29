import {
  convertPlace,
  followChanges,
  followPlace,
  followWord,
  getTabChain,
  isLinkedBible,
  linkPlacedTab,
  toggleTabChain,
  type ReadingPlace,
} from '../tabFollowing'
import type { BibleTab, TabGroup, TabItem } from '../tabs'

jest.mock('~helpers/biblesDb', () => ({}))
jest.mock('~i18n', () => ({ __esModule: true, default: { t: (key: string) => key } }))
jest.mock('~helpers/bibleVersions', () => ({}))
jest.mock('~helpers/verseToReference', () => ({ __esModule: true, default: (key: string) => key }))
jest.mock('~helpers/generateUUID', () => ({ __esModule: true, default: () => 'new' }))

const JOHN = 43
const MATTHEW = 40

const bible = (id: string, book: number, chapter: number, data: Partial<BibleTab['data']> = {}) =>
  ({
    id,
    title: id,
    type: 'bible',
    isRemovable: true,
    data: {
      selectedVersion: 'LSG',
      selectedBook: { Numero: book, Nom: `${book}`, Chapitres: 28 },
      selectedChapter: chapter,
      selectedVerse: 1,
      parallelVersions: [],
      selectedVerses: {},
      temp: {},
      ...data,
    },
  }) as unknown as TabItem
const other = (id: string, type: TabItem['type'], data: object = {}) =>
  ({ id, title: id, type, isRemovable: true, data }) as unknown as TabItem

const group = (tabs: TabItem[], off?: string[]): TabGroup => ({
  id: 'g',
  name: 'g',
  isDefault: true,
  tabs,
  activeTabIndex: 0,
  createdAt: 1,
  updatedAt: 1,
  tables: [{ id: 't', cols: tabs.map(({ id }) => ({ w: 1, tabs: [id] })), ...(off && { off }) }],
})
const at = (book: number, chapter: number, verse: number): ReadingPlace => ({
  book,
  chapter,
  verse,
  version: 'LSG',
})
const data = (value: TabGroup, id: string) =>
  value.tabs.find(tab => tab.id === id)!.data as Record<string, unknown>
const setData = (value: TabGroup, id: string, next: object): TabGroup => ({
  ...value,
  tabs: value.tabs.map(tab =>
    tab.id === id ? ({ ...tab, data: { ...tab.data, ...next } } as TabItem) : tab
  ),
})

describe('getTabChain', () => {
  it('shows a chain only on what has a text to follow', () => {
    const value = group([
      bible('john', JOHN, 6),
      bible('john-kjv', JOHN, 6, { selectedVersion: 'KJV' }),
      bible('matthew', MATTHEW, 4),
      other('commentary', 'commentary', { verse: '43-6-1' }),
      other('strong', 'strong'),
      other('dictionary', 'dictionary'),
      other('study', 'study'),
    ])
    const chains = Object.fromEntries(value.tabs.map(({ id }) => [id, getTabChain(value, id)]))
    expect(chains).toEqual({
      john: 'on',
      'john-kjv': 'on',
      matthew: undefined,
      commentary: 'on',
      strong: 'on',
      dictionary: undefined,
      study: undefined,
    })
  })

  it('shows none without a text, on an introduction or on a few verses', () => {
    expect(
      getTabChain(group([other('a', 'commentary', { verse: '43-6-1' }), other('b', 'strong')]), 'a')
    ).toBeUndefined()
    const focused = { contextDisplayMode: 'focused' as const }
    const value = group([bible('a', JOHN, 6, focused), bible('b', JOHN, 6)])
    expect(getTabChain(value, 'a')).toBeUndefined()
    expect(isLinkedBible(value, 'a', 'b')).toBe(false)
  })
})

describe('followPlace', () => {
  const value = group(
    [
      bible('john', JOHN, 6),
      other('all', 'commentary', { verse: '43-6-1' }),
      other('one', 'commentary-resource', {
        projectionId: 'p',
        book: 43,
        chapter: 5,
        sectionId: 's',
      }),
      other('compare', 'compare', { selectedVerses: { '43-6-1': true } }),
      other('cut', 'commentary', { verse: '43-6-1' }),
    ],
    ['cut']
  )

  it('shows the verse in the tabs that follow, and leaves the others', () => {
    const next = followPlace(value, 't', at(JOHN, 6, 16))
    expect(data(next, 'all').verse).toBe('43-6-16')
    expect(data(next, 'compare').selectedVerses).toEqual({ '43-6-16': true })
    expect(data(next, 'one')).toMatchObject({ chapter: 6 })
    expect(data(next, 'one').sectionId).toBeUndefined()
    expect(data(next, 'cut').verse).toBe('43-6-1')
  })

  it('changes nothing when they already show it', () => {
    const next = followPlace(value, 't', at(JOHN, 6, 16))
    expect(followPlace(next, 't', at(JOHN, 6, 16))).toBe(next)
  })
})

describe('followChanges', () => {
  const start = group([
    bible('lead', JOHN, 6),
    bible('kjv', JOHN, 6, { selectedVersion: 'KJV' }),
    bible('matthew', MATTHEW, 4),
  ])

  it('takes the linked text along to another chapter', () => {
    const moved = setData(start, 'lead', { selectedChapter: 7, selectedVerse: 1 })
    const next = followChanges(start, moved, 't', 'lead')
    expect(data(next, 'kjv').selectedChapter).toBe(7)
    expect(data(next, 'matthew').selectedChapter).toBe(4)
  })

  it('cuts the chain of a text already open on the chapter the lead arrives at', () => {
    const before = group([
      bible('lead', JOHN, 6),
      bible('kjv', JOHN, 7, { selectedVersion: 'KJV' }),
    ])
    const next = followChanges(before, setData(before, 'lead', { selectedChapter: 7 }), 't', 'lead')
    expect(getTabChain(next, 'kjv')).toBe('off')
  })

  it('links a copy once it is displayed otherwise, and cuts it when it becomes one', () => {
    const copy = group([bible('lead', JOHN, 6), bible('copy', JOHN, 6)], ['copy'])
    const changed = setData(copy, 'copy', { interlinearMode: 'interlinear' })
    const linked = followChanges(copy, changed, 't', 'lead')
    expect(getTabChain(linked, 'copy')).toBe('on')
    const back = setData(linked, 'copy', { interlinearMode: 'hidden' })
    expect(getTabChain(followChanges(linked, back, 't', 'lead'), 'copy')).toBe('off')
  })
})

describe('linkPlacedTab', () => {
  const place = at(JOHN, 6, 16)

  it('cuts the chain of a copy, of a commentary on another passage and of a tab set aside', () => {
    const chainOf = (tab: TabItem, isKept = false) =>
      getTabChain(
        linkPlacedTab(group([bible('lead', JOHN, 6), tab]), tab.id, 'lead', { place, isKept }),
        tab.id
      )
    expect(chainOf(bible('x', JOHN, 6))).toBe('off')
    expect(chainOf(bible('x', JOHN, 6, { selectedVersion: 'KJV' }))).toBe('on')
    expect(chainOf(other('x', 'commentary', { verse: '40-4-7' }))).toBe('off')
    expect(chainOf(other('x', 'commentary', { verse: '43-6-2' }))).toBe('on')
    expect(chainOf(other('x', 'strong'))).toBe('on')
    expect(chainOf(other('x', 'strong'), true)).toBe('off')
  })
})

describe('toggleTabChain', () => {
  it('brings a tab back to the text that leads', () => {
    const cut = group(
      [bible('lead', JOHN, 6), other('commentary', 'commentary', { verse: '40-4-7' })],
      ['commentary']
    )
    const next = toggleTabChain(cut, 'commentary', 'lead', at(JOHN, 6, 16))
    expect(getTabChain(next, 'commentary')).toBe('on')
    expect(data(next, 'commentary').verse).toBe('43-6-16')
    const again = toggleTabChain(next, 'commentary', 'lead', at(JOHN, 6, 16))
    expect(again.tables![0].off).toEqual(['commentary'])
  })
})

describe('followWord', () => {
  const word = { identityKind: 'step', identityCode: 'G2316', book: 43 } as never

  it('shows the word in the Strong tab that follows', () => {
    const value = group([bible('lead', JOHN, 6), other('strong', 'strong')])
    expect(data(followWord(value, 't', word)!.group, 'strong')).toMatchObject({
      identityCode: 'G2316',
    })
  })

  it('says when none does', () => {
    const value = group([bible('lead', JOHN, 6), other('strong', 'strong')], ['strong'])
    expect(followWord(value, 't', word)).toBeNull()
  })
})

describe('convertPlace', () => {
  it('names the verse in the numbering of the other version', () => {
    expect(convertPlace({ book: 19, chapter: 51, verse: 3, version: 'LSG' }, 'KJV')).toMatchObject({
      chapter: 51,
      verse: 1,
    })
  })
})
