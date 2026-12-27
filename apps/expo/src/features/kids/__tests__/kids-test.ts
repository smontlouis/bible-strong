import { buildCatalog, matchesSearch, splitNames, splitPage, type RawCatalog } from '../kidsCatalog'
import { coverPicture, pagePicture } from '../kidsConfig'
import { layoutPath, SLICE_COUNT, walkTable } from '../kidsPathLayout'
import { previewOf, setPreviews } from '../kidsPreviews'

const story = (e: number, title: string, people: number[]) => ({
  e,
  t: [title, `${title} (en)`] as [string, string],
  r: [`Genèse ${e}`, `Genesis ${e}`] as [string, string],
  a: 4,
  m: 3,
  n: 8,
  c: 1,
  g: people,
})

const raw: RawCatalog = {
  series: [
    {
      k: 'commencements',
      t: ['Les commencements', 'In the beginning'],
      h: [story(1, 'Ève', [0]), story(2, 'Noé', [1])],
    },
    {
      k: 'noel',
      t: ['Noël', 'Christmas'],
      h: [1, 2, 3, 4].map(e => story(e, `Jésus ${e}`, e === 1 ? [0, 2] : [2])),
    },
  ],
  people: [
    { s: 'eve', n: ['Ève', 'Eve'], d: ['', ''] },
    { s: 'noe', n: ['Noé', 'Noah'], d: ['', ''] },
    { s: 'jesus', n: ['Jésus', 'Jesus'], d: ['', ''] },
  ],
  periods: [
    { t: ['Début', 'Start'], d: ['', ''], bg: [{ f: '01', c: '#111111', s: ['commencements'] }] },
    { t: ['Étoile', 'Star'], d: ['', ''], bg: [{ f: '13', c: '#222222', s: ['noel'] }] },
  ],
  objects: { commencements: [{ n: 'ane', x: 0, w: 20, m: 'va', dy: 0 }] },
  atlas: {},
  loops: [],
}
const catalog = buildCatalog(raw, 0)

describe('the catalogue of the children’s stories', () => {
  it('numbers the stories through all the series and reads them in one language', () => {
    expect(catalog.stories.map(({ index, id }) => `${index} ${id}`).slice(0, 3)).toEqual([
      '0 commencements-1',
      '1 commencements-2',
      '2 noel-1',
    ])
    expect(buildCatalog(raw, 1).stories[1].title).toBe('Noé (en)')
    expect(catalog.series.map(({ newTestament }) => newTestament)).toEqual([false, true])
  })

  it('finds a story by a person’s name typed without accents', () => {
    expect(
      catalog.stories.filter(item => matchesSearch(item, 'jesus 3')).map(({ id }) => id)
    ).toEqual(['noel-3'])
  })

  it('finds a word by its first letters, never by its middle', () => {
    const [eve, noah] = catalog.stories
    const dream = { ...noah, haystack: 'le reve d’elie, la tour inachevee, genese 3:1' }
    expect(matchesSearch(eve, 'Éve')).toBe(true)
    expect(matchesSearch(dream, 'Éve')).toBe(false)
    expect(matchesSearch(dream, 'éli ')).toBe(true)
    expect(matchesSearch(dream, 'l’a tour 3:1')).toBe(false)
    expect(matchesSearch(dream, 'tour 3:1')).toBe(true)
  })

  it('marks the first mention of a name, never the middle of a word', () => {
    const [eve] = catalog.people
    const parts = splitNames('Le rêve d’Ève. Ève dort.', [{ person: eve, words: ['Ève', 'ève'] }])
    expect(parts.map(part => (part.person ? `[${part.text}]` : part.text))).toEqual([
      'Le rêve d’',
      '[Ève]',
      '. Ève dort.',
    ])
  })

  it('marks the hard sentences without showing their tags, and can leave them out', () => {
    const [eve] = catalog.people
    const names = [{ person: eve, words: ['Ève'] }]
    const page =
      'Il vient. <sensible>Il tue Ève.</sensible> Fin d’Ève<sensible>, dehors</sensible>.'
    const show = (hidden?: boolean) =>
      splitPage(page, names, hidden).map(({ text, person, sensitive }) =>
        [sensitive && '!', person && '@', text].filter(Boolean).join('')
      )
    expect(show()).toEqual([
      'Il vient. ',
      '!Il tue ',
      '!@Ève',
      '!.',
      ' Fin d’Ève',
      '!, dehors',
      '.',
    ])
    expect(show(true)).toEqual(['Il vient. Fin d’', '@Ève', '.'])
    expect(splitPage('Un <sensible>oubli', [])).toEqual([{ text: 'Un oubli', sensitive: false }])
  })
})

describe('the path', () => {
  const layout = layoutPath(catalog, 390)

  it('scales with the page, so the painted strip always fits', () => {
    const wide = layoutPath(catalog, 780)
    expect(wide.height).toBeCloseTo(layout.height * 2)
    expect(wide.stops[1].y).toBeCloseTo(layout.stops[1].y * 2)
    expect(layout.slices).toHaveLength(SLICE_COUNT)
  })

  it.each([390, 780])(
    'hangs its lanterns evenly from one medallion to the next at %i wide',
    width => {
      const { segments, stops, medallion, scale } = layoutPath(catalog, width)
      const [, first] = segments
      expect(first.lanterns).toHaveLength(2)
      const edge = medallion / 2 + 16 * scale
      const apart = (one: { x: number; y: number }, other: { x: number; y: number }) =>
        Math.hypot(one.x - other.x, one.y - other.y)
      expect(apart(first.lanterns[0], stops[0])).toBeCloseTo(edge, 0)
      expect(apart(first.lanterns[1], stops[1])).toBeCloseTo(edge, 0)
      const gaps = segments[2].lanterns
        .slice(1)
        .map((lantern, index) => apart(lantern, segments[2].lanterns[index]))
      for (const gap of gaps) expect(gap / gaps[0]).toBeCloseTo(1, 1)
    }
  )

  it('hangs its clouds between the medallions, so none hides a name for long', () => {
    expect(layout.clouds.length).toBeGreaterThan(0)
    for (const cloud of layout.clouds) {
      for (const stop of layout.stops) expect(Math.abs(cloud - stop.y)).toBeGreaterThan(100)
    }
  })

  it('walks at an even pace from one medallion to the next', () => {
    const { xs, ys, length } = walkTable(layout.segments[1], 16)
    const steps = xs
      .slice(1)
      .map((x, index) => Math.hypot(x - xs[index], ys[index + 1] - ys[index]))
    for (const step of steps) expect(step).toBeCloseTo(length / 16, -1)
  })
})

describe('the previews', () => {
  afterEach(() => setPreviews(undefined))

  it('finds the preview of a picture by its address', () => {
    expect(previewOf(coverPicture('noel-3'))).toBeUndefined()
    setPreviews({ t: { 'noel-3': 'AA==' }, v: {}, d: {}, p: { 'noel-3': ['BB==', 'CC=='] } })
    expect(previewOf(coverPicture('noel-3'))).toEqual({ thumbhash: 'AA==' })
    expect(previewOf(pagePicture('noel-3', 2))).toEqual({ thumbhash: 'CC==' })
    expect(previewOf(pagePicture('noel-3', 9))).toBeUndefined()
    expect(previewOf('https://example.com/t/noel-3.webp')).toBeUndefined()
  })
})
