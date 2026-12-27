/* eslint-disable import/first */
jest.mock('~helpers/bcvParser', () => ({
  parseBibleReferenceSegments: jest.fn(() => []),
}))

jest.mock('~i18n', () => ({
  __esModule: true,
  default: {
    t: (key: string) => key,
  },
}))

import {
  getSearchFacets,
  getSearchResultsModel,
  getSectionsForFacet,
  shouldShowSearchResultsList,
} from '../searchResultsModel'
import type { SearchEntityResult } from '../shared/searchResultTypes'

const t = (key: string) => key

const emptyLoading = {
  passages: false,
  notes: false,
  links: false,
  studies: false,
  strong: false,
  dictionary: false,
  nave: false,
}

const allFilters = {
  passages: true,
  notes: true,
  links: true,
  studies: true,
  strong: true,
  dictionary: true,
  nave: true,
}

const baseInput = {
  query: 'note',
  debouncedQuery: 'note',
  itemFilters: allFilters,
  noteResults: [],
  linkResults: [],
  studyResults: [],
  strongResults: [],
  dictionaryResults: [],
  naveResults: [],
  passageResults: [],
  totalPassageCount: 0,
  searchError: null,
  loading: emptyLoading,
  t,
}

const noteResult: SearchEntityResult = {
  id: 'note:1',
  type: 'notes',
  iconType: 'notes',
  title: 'Note 1',
  subtitle: 'Note',
}

describe('searchResultsModel', () => {
  it('shows results for browse mode regardless of query length', () => {
    expect(
      shouldShowSearchResultsList({
        query: '',
        debouncedQuery: '',
        browseItemType: 'notes',
      })
    ).toBe(true)
  })

  it('requires the minimum query length outside browse mode', () => {
    expect(shouldShowSearchResultsList({ query: 'a', debouncedQuery: 'a' })).toBe(false)
    expect(shouldShowSearchResultsList({ query: 'ab', debouncedQuery: 'ab' })).toBe(true)
  })

  it('builds enabled result sections in search display order', () => {
    const model = getSearchResultsModel({
      ...baseInput,
      noteResults: [noteResult],
      linkResults: [
        {
          id: 'link:1',
          type: 'links',
          iconType: 'links',
          title: 'Link 1',
          subtitle: 'Link',
        },
      ],
    })

    expect(model.sections.map(section => section.id)).toEqual(['notes', 'links'])
    expect(model.sections[0].items).toEqual([noteResult])
  })

  it('lists the Book introductions a query names with the Bible references (ADR-0121)', () => {
    const introduction: SearchEntityResult = {
      id: 'book-introduction:43',
      type: 'passages',
      iconType: 'passages',
      title: 'Jean · Introduction',
    }
    const model = getSearchResultsModel({
      ...baseInput,
      query: 'Jean',
      debouncedQuery: 'Jean',
      bookIntroductionResults: [introduction],
    })

    expect(model.sections[0]).toEqual(
      expect.objectContaining({ id: 'reference', items: [introduction] })
    )
    const withoutPassages = getSearchResultsModel({
      ...baseInput,
      itemFilters: { ...allFilters, passages: false },
      bookIntroductionResults: [introduction],
    })
    expect(withoutPassages.sections.map(section => section.id)).not.toContain('reference')
  })

  it('displays and opens the matched STEP Strong identity', () => {
    const model = getSearchResultsModel({
      ...baseInput,
      strongResults: [
        {
          id: 11446,
          stepCode: 'H0310A',
          classicStrong: 'H0310',
          language: 'hebrew',
          original: 'כֵּן',
          transliteration: 'kēn',
          gloss: 'ainsi',
        },
      ],
    })

    expect(model.sections[0].items[0]).toEqual(
      expect.objectContaining({
        chip: 'H0310A',
        endpoint: expect.objectContaining({ code: '310A' }),
        strongReference: { language: 'hebrew', code: 'H0310A' },
      })
    )
  })

  it('keeps an empty passages section visible while passages are loading', () => {
    const model = getSearchResultsModel({
      ...baseInput,
      loading: { ...emptyLoading, passages: true },
    })

    expect(model.sections).toEqual([
      expect.objectContaining({
        id: 'passages',
        items: [],
      }),
    ])
  })

  it('reports browse loading for the active browse item type only', () => {
    const model = getSearchResultsModel({
      ...baseInput,
      browseItemType: 'strong',
      loading: { ...emptyLoading, strong: true, dictionary: true },
    })

    expect(model.isBrowseLoading).toBe(true)
    expect(model.showNoResults).toBe(false)
  })

  it('does not report no results while a Strong example is still loading', () => {
    const model = getSearchResultsModel({
      ...baseInput,
      query: 'H430',
      debouncedQuery: 'H430',
      loading: { ...emptyLoading, strong: true },
    })

    expect(model.isLoading).toBe(true)
    expect(model.showNoResults).toBe(false)
  })

  it('starts loading immediately when a Strong example is waiting for debounce', () => {
    const model = getSearchResultsModel({
      ...baseInput,
      query: 'G26',
      debouncedQuery: '',
    })

    expect(model.isLoading).toBe(true)
    expect(model.showNoResults).toBe(false)
    expect(model.shouldRenderSearchList).toBe(true)
  })

  it('reports no results when the visible query has no sections and nothing is loading', () => {
    const model = getSearchResultsModel(baseInput)

    expect(model.showNoResults).toBe(true)
    expect(model.shouldRenderSearchList).toBe(true)
  })

  it('builds result facets by source and aggregates the global count', () => {
    const model = getSearchResultsModel({
      ...baseInput,
      noteResults: [noteResult],
      strongResults: [
        {
          id: 26,
          stepCode: 'G0026',
          classicStrong: 'G0026',
          language: 'greek',
          original: 'ἀγάπη',
          transliteration: 'agapē',
          gloss: 'amour',
        },
      ],
    })

    expect(getSearchFacets(model.sections)).toEqual([
      { id: 'all', count: 2 },
      { id: 'notes', count: 1 },
      { id: 'strong', count: 1 },
    ])
  })

  it('filters result sections without mutating the search source filters', () => {
    const model = getSearchResultsModel({
      ...baseInput,
      noteResults: [noteResult],
      linkResults: [
        {
          id: 'link:1',
          type: 'links',
          iconType: 'links',
          title: 'Link 1',
          subtitle: 'Link',
        },
      ],
    })

    expect(getSectionsForFacet(model.sections, 'notes').map(section => section.id)).toEqual([
      'notes',
    ])
    expect(getSectionsForFacet(model.sections, 'all')).toBe(model.sections)
  })

  it('keeps passage facets first even when passage results arrive last', () => {
    expect(
      getSearchFacets([
        {
          id: 'notes',
          title: 'Notes',
          count: 1,
          items: [],
          itemFilterType: 'notes',
        },
        {
          id: 'passages',
          title: 'Passages',
          count: 12,
          items: [],
          itemFilterType: 'passages',
        },
      ])
    ).toEqual([
      { id: 'all', count: 13 },
      { id: 'passages', count: 12 },
      { id: 'notes', count: 1 },
    ])
  })
})

const passage = {
  version: 'LSG',
  book: 43,
  chapter: 3,
  verse: 16,
  text: 'Dieu aime',
  highlighted: 'Dieu {{aime}}',
}
const topicPassage = {
  ...passage,
  verse: 17,
  endChapter: 3,
  endVerse: 18,
  highlighted: 'Dieu a envoyé son Fils',
  match: { kind: 'topic' as const, topicLabel: 'Amour', sources: ['nave', 'torrey'] },
}

it('shows the passages found by meaning apart from the words, with their own total', () => {
  const model = getSearchResultsModel({
    ...baseInput,
    passageResults: [passage],
    totalPassageCount: 120,
    meaningResults: [topicPassage],
    totalMeaningCount: 40,
  })
  expect(model.sections.map(section => section.id)).toEqual(['passages', 'meaning'])
  expect(getSearchFacets(model.sections)).toEqual([
    { id: 'all', count: 160 },
    { id: 'passages', count: 120 },
    { id: 'meaning', count: 40 },
  ])
  expect(model.sections[0].items[0].passageReason).toBeUndefined()
  expect(model.sections[1].items[0]).toMatchObject({
    id: 'meaning:LSG:43:3:17',
    type: 'passages',
    title: 'Jean 3:17-18',
    passageReason: 'search.passageReason.topic · Nave, Torrey',
  })
})

it('keeps the passages visible while the search by meaning loads or fails', () => {
  for (const failed of [false, true]) {
    const model = getSearchResultsModel({
      ...baseInput,
      passageResults: [passage],
      totalPassageCount: 1,
      loading: { ...emptyLoading, meaning: !failed },
      semanticSearchError: failed ? 'unavailable' : null,
    })
    expect(model.sections.find(section => section.id === 'passages')?.items).toHaveLength(1)
    expect(model.sections.find(section => section.id === 'meaning')?.items).toHaveLength(0)
    expect(model.showNoResults).toBe(false)
  }
})

it('leaves out the search by meaning when its source is off', () => {
  const model = getSearchResultsModel({
    ...baseInput,
    itemFilters: { ...allFilters, meaning: false },
    passageResults: [passage],
    totalPassageCount: 1,
    meaningResults: [topicPassage],
    totalMeaningCount: 1,
  })
  expect(model.sections.map(section => section.id)).toEqual(['passages'])
})

it('puts commentaries, plans and the timeline after every other section', () => {
  const model = getSearchResultsModel({
    ...baseInput,
    catalogResults: [
      { id: 'timeline:a', title: 'Moïse', type: 'timeline', iconType: 'timeline' },
      { id: 'plan:a', title: 'Lecture', type: 'plan', iconType: 'plan' },
      { id: 'commentary:a', title: 'Study notes', type: 'commentary', iconType: 'commentary' },
    ],
    itemFilters: { ...allFilters, commentary: true, plan: true, timeline: true },
    noteResults: [noteResult],
    passageResults: [passage],
    totalPassageCount: 1,
    meaningResults: [topicPassage],
    totalMeaningCount: 1,
  })
  expect(model.sections.map(section => section.id)).toEqual([
    'passages',
    'meaning',
    'notes',
    'commentary',
    'plan',
    'timeline',
  ])
})

it('integrates catalog matches into existing result sections and counted facets', () => {
  const catalogResults: SearchEntityResult[] = [
    { id: 'commentary:a', title: 'Study notes', type: 'commentary', iconType: 'commentary' },
    { id: 'timeline:a', title: 'Moïse', type: 'timeline', iconType: 'timeline' },
    { id: 'plan:a', title: 'Lecture', type: 'plan', iconType: 'plan' },
  ]
  const model = getSearchResultsModel({
    ...baseInput,
    catalogResults,
    itemFilters: { ...allFilters, commentary: true, timeline: true, plan: false },
  })
  expect(model.sections.map(section => section.id)).toEqual(['commentary', 'timeline'])
  expect(getSearchFacets(model.sections)).toEqual([
    { id: 'all', count: 2 },
    { id: 'commentary', count: 1 },
    { id: 'timeline', count: 1 },
  ])
  expect(getSectionsForFacet(model.sections, 'timeline')[0].items[0].title).toBe('Moïse')
})

it('keeps catalog loading and failures inside the selected result section', () => {
  const model = getSearchResultsModel({
    ...baseInput,
    query: '',
    debouncedQuery: '',
    browseItemType: 'plan',
    itemFilters: { ...allFilters, plan: true },
    loading: { ...emptyLoading, catalog: ['plan'] },
  })
  expect(model.isBrowseLoading).toBe(true)
  expect(model.sections[0]).toMatchObject({ id: 'plan', count: 0, items: [] })
})

const named = (
  type: 'person' | 'place',
  title: string,
  match: 'exact' | 'name' | 'description'
): SearchEntityResult => ({
  id: `entity:${title}`,
  title,
  type,
  iconType: type,
  catalogResult: {
    id: title,
    title,
    type,
    match,
    route: { pathname: '/strong/entity', params: {} },
  },
})

it('leads with the person a query names in full, before the verses that name them', () => {
  const model = getSearchResultsModel({
    ...baseInput,
    itemFilters: { ...allFilters, person: true, place: true },
    catalogResults: [named('person', 'Josué', 'exact'), named('place', 'Josué-ville', 'name')],
    passageResults: [passage],
    totalPassageCount: 1,
    noteResults: [noteResult],
  })
  expect(model.sections.map(section => section.id)).toEqual([
    'person',
    'passages',
    'place',
    'notes',
  ])
})

it('says only of the catalog that failed that it could not be read', () => {
  const model = getSearchResultsModel({
    ...baseInput,
    itemFilters: { ...allFilters, person: true, place: true, plan: true, timeline: true },
    catalogErrors: ['timeline'],
  })
  expect(model.sections.map(section => section.id)).toEqual(['timeline'])
})
