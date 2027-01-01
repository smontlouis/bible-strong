import {
  bringLinkedTexts,
  convertPlace,
  followChanges,
  followPlace,
  followWord,
  getLinkedSelection,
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
      other('studies', 'study'),
      other('study', 'study', { studyId: 's' }),
      other('notes', 'notes'),
      other('note', 'notes', { noteId: 'n' }),
    ])
    const chains = Object.fromEntries(value.tabs.map(({ id }) => [id, getTabChain(value, id)]))
    expect(chains).toEqual({
      john: 'on',
      'john-kjv': 'on',
      matthew: undefined,
      commentary: 'on',
      strong: 'on',
      dictionary: undefined,
      studies: 'on',
      study: undefined,
      notes: 'on',
      note: undefined,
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

  const chapter = at(JOHN, 6, 1)
  const select = (...verses: number[]): ReadingPlace => ({
    ...chapter,
    selection: Object.fromEntries(verses.map(verse => [`43-6-${verse}`, true as const])),
  })

  it('leaves the commentaries of the chapter free without a selection', () => {
    const next = followPlace(value, 't', chapter, at(JOHN, 5, 1))
    expect(data(next, 'all')).toEqual({ verse: '43-6-1' })
    expect(data(next, 'one')).toEqual({ projectionId: 'p', book: 43, chapter: 6 })
  })

  it('keeps to the verse selected, and leaves the others', () => {
    const next = followPlace(value, 't', select(16), chapter)
    expect(data(next, 'all')).toEqual({ verse: '43-6-16', version: 'LSG' })
    expect(data(next, 'compare').selectedVerses).toEqual({ '43-6-16': true })
    expect(data(next, 'one')).toEqual({
      projectionId: 'p',
      book: 43,
      chapter: 6,
      verseKeys: ['43-6-16'],
      version: 'LSG',
    })
    expect(data(next, 'cut').verse).toBe('43-6-1')
  })

  it('keeps to several verses, in the order of the text', () => {
    const next = followPlace(value, 't', select(17, 9, 16), chapter)
    expect(data(next, 'all')).toEqual({
      verse: '43-6-9',
      verses: ['43-6-9', '43-6-16', '43-6-17'],
      version: 'LSG',
    })
    expect(data(next, 'one').verseKeys).toEqual(['43-6-9', '43-6-16', '43-6-17'])
  })

  it('shows the whole chapter again once nothing is selected', () => {
    const selected = followPlace(value, 't', select(16), chapter)
    const next = followPlace(selected, 't', chapter, select(16))
    expect(data(next, 'all')).toEqual({ verse: '43-6-1', verses: [], version: 'LSG' })
    expect(data(next, 'one')).toEqual({ projectionId: 'p', book: 43, chapter: 6 })
    // Two texts are compared verse by verse: there is no chapter to go back to.
    expect(data(next, 'compare').selectedVerses).toEqual({ '43-6-16': true })
  })

  it('goes to the chapter the reader opens', () => {
    const next = followPlace(value, 't', at(JOHN, 7, 1), select(16))
    expect(data(next, 'all')).toEqual({ verse: '43-7-1', verses: [], version: 'LSG' })
  })

  it('changes nothing while the same verses are selected', () => {
    const place = select(16)
    expect(followPlace(value, 't', { ...place, verse: 4 }, place)).toBe(value)
  })

  it('opens the chapter where the commentary numbers these verses', () => {
    const malachi = group([
      bible('lead', 39, 3),
      other('one', 'commentary-resource', {
        projectionId: 'barnes:en',
        book: 39,
        chapter: 3,
      }),
    ])
    const before: ReadingPlace = { book: 39, chapter: 3, verse: 1, version: 'LSG' }
    const place = { ...before, selection: { '39-3-23': true as const } }
    expect(data(followPlace(malachi, 't', place, before), 'one')).toMatchObject({
      chapter: 4,
      verseKeys: ['39-3-23'],
    })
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

  it('cuts the chain of a copy, of a commentary on another passage', () => {
    const chainOf = (tab: TabItem) =>
      getTabChain(
        linkPlacedTab(group([bible('lead', JOHN, 6), tab]), tab.id, 'lead', place),
        tab.id
      )
    expect(chainOf(bible('x', JOHN, 6))).toBe('off')
    expect(chainOf(bible('x', JOHN, 6, { selectedVersion: 'KJV' }))).toBe('on')
    expect(chainOf(other('x', 'commentary', { verse: '40-4-7' }))).toBe('off')
    expect(chainOf(other('x', 'commentary', { verse: '43-6-2' }))).toBe('on')
    expect(chainOf(other('x', 'strong'))).toBe('on')
  })

  it('links a second Strong tab only when the first one stays where it is', () => {
    const tabs = [bible('lead', JOHN, 6), other('first', 'strong'), other('x', 'strong')]
    const chainOf = (off: string[]) =>
      getTabChain(linkPlacedTab(group(tabs, off), 'x', 'lead', place), 'x')
    expect(chainOf([])).toBe('off')
    expect(chainOf(['first'])).toBe('on')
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
    expect(data(next, 'commentary')).toEqual({ verse: '43-6-1', verses: [], version: 'LSG' })
    const again = toggleTabChain(next, 'commentary', 'lead', at(JOHN, 6, 16))
    expect(again.tables![0].off).toEqual(['commentary'])
  })

  it('leaves the other Strong tab where it is when a second one is linked', () => {
    const cut = group(
      [bible('lead', JOHN, 6), other('first', 'strong'), other('second', 'strong')],
      ['second']
    )
    expect(toggleTabChain(cut, 'second', 'lead').tables![0].off).toEqual(['first'])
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

describe('getLinkedSelection', () => {
  const select = (...verses: number[]) =>
    Object.fromEntries(verses.map(verse => [`${JOHN}-6-${verse}`, true as const]))

  it('marks the verses selected in the other texts linked to theirs, run by run', () => {
    const tabs = [
      bible('a', JOHN, 6, { selectedVerses: select(12, 3, 4) }),
      bible('b', JOHN, 6, { selectedVersion: 'BHG' }),
      bible('elsewhere', MATTHEW, 4),
      bible('cut', JOHN, 6, { selectedVersion: 'KJV' }),
    ]
    expect(getLinkedSelection(group(tabs, ['cut']), 'a')).toEqual([
      { tabId: 'b', start: 3, end: 4 },
      { tabId: 'b', start: 12, end: 12 },
    ])
  })

  it('marks the text that leads when the verses are selected in one linked to it', () => {
    const tabs = [
      bible('a', JOHN, 6),
      bible('b', JOHN, 6, { selectedVersion: 'BHG', selectedVerses: select(3) }),
    ]
    expect(getLinkedSelection(group(tabs), 'a')).toEqual([{ tabId: 'a', start: 3, end: 3 }])
  })

  it('names the verses in the numbering of each text', () => {
    const tabs = [
      bible('a', 19, 51, { selectedVerses: { '19-51-3': true, '19-51-4': true } }),
      bible('b', 19, 51, { selectedVersion: 'KJV' }),
    ]
    expect(getLinkedSelection(group(tabs), 'a')).toEqual([{ tabId: 'b', start: 1, end: 2 }])
  })

  it('marks nothing without a selection', () => {
    const tabs = [bible('a', JOHN, 6), bible('b', JOHN, 6, { selectedVersion: 'BHG' })]
    expect(getLinkedSelection(group(tabs), 'a')).toEqual([])
  })
})

describe('followChanges with a selection', () => {
  const verses = (verse: number) => ({ [`${JOHN}-6-${verse}`]: true as const })
  const texts = (a: object, b: object, off?: string[]) =>
    group(
      [
        bible('a', JOHN, 6, { selectedVerses: a } as Partial<BibleTab['data']>),
        bible('b', JOHN, 6, { selectedVersion: 'BHG', selectedVerses: b } as Partial<
          BibleTab['data']
        >),
      ],
      off
    )
  const former = verses(3)

  it('replaces the verses selected in a linked text', () => {
    const next = followChanges(texts(former, {}), texts(former, verses(9)), 't', 'b')
    expect(data(next, 'a').selectedVerses).toEqual({})
    expect(data(next, 'b').selectedVerses).toEqual(verses(9))
  })

  it('keeps those of a text whose chain is cut', () => {
    const next = followChanges(texts(former, {}, ['b']), texts(former, verses(9), ['b']), 't', 'b')
    expect(data(next, 'a').selectedVerses).toBe(former)
  })

  it('leaves a selection alone when another text is deselected', () => {
    const next = followChanges(texts(former, verses(9)), texts(former, {}), 't', 'b')
    expect(data(next, 'a').selectedVerses).toBe(former)
  })
})

describe('read one at a time, on a phone', () => {
  const place = at(JOHN, 6, 1)
  const selected = { ...place, verse: 16, selection: { '43-6-16': true as const } }

  it('leaves the commentaries on the verse once it is no longer selected', () => {
    const value = group([bible('lead', JOHN, 6), other('com', 'commentary', { verse: '43-6-1' })])
    const next = followPlace(value, 't', selected, place, true)
    expect(data(next, 'com')).toMatchObject({ verse: '43-6-16' })
    expect(followPlace(next, 't', place, selected, true)).toBe(next)
  })

  it('brings the linked texts to the verse read, and leaves the others', () => {
    const value = group(
      [
        bible('lead', JOHN, 6),
        bible('kjv', JOHN, 6),
        bible('off', JOHN, 6),
        bible('mt', MATTHEW, 4),
      ],
      ['off']
    )
    const next = bringLinkedTexts(value, 'lead', 16)
    expect(data(next, 'kjv')).toMatchObject({ selectedVerse: 16 })
    expect(data(next, 'off')).toMatchObject({ selectedVerse: 1 })
    expect(data(next, 'mt')).toMatchObject({ selectedVerse: 1 })
    expect(data(next, 'lead')).toMatchObject({ selectedVerse: 1 })
  })
})
