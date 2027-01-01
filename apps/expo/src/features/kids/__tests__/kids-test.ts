import {
  buildCatalog,
  matchesSearch,
  saidLength,
  splitNames,
  splitPage,
  splitSaid,
} from '../kidsCatalog'
import {
  BASE_PACK,
  fileKey,
  packsOf,
  parseKids,
  readFileName,
  type KidsFiles,
  type KidsIndex,
  type KidsTitles,
  wordTimes,
} from '../kidsFormat'
import { layoutPath, pointOnSegment, SLICE_COUNT, stretchTiles, walkTable } from '../kidsPathLayout'

const story = (e: number, people: number[]) => ({ e, a: 4, m: 3, n: 8, c: 1, g: people })

const index: KidsIndex = {
  series: [
    { k: 'commencements', h: [story(1, [0]), story(2, [1])] },
    { k: 'noel', h: [1, 2, 3, 4].map(e => story(e, e === 1 ? [0, 2] : [2])) },
  ],
  people: [{ s: 'eve', u: 'Eve@Gen.3.20' }, { s: 'noe' }, { s: 'jesus' }],
  periods: [
    { bg: [{ f: '01', c: '#111111', s: ['commencements'] }] },
    { bg: [{ f: '13', c: '#222222', s: ['noel'] }] },
  ],
  objects: { commencements: [{ n: 'ane', x: 0, w: 20, m: 'va', dy: 0 }] },
  atlas: {},
  loops: [],
  files: {},
}
const titles: KidsTitles = {
  periods: [
    { t: 'Début', d: '' },
    { t: 'Étoile', d: '' },
  ],
  series: { commencements: 'Les commencements', noel: 'Noël' },
  stories: {
    'commencements-1': { t: 'Ève', r: 'Genèse 1' },
    'commencements-2': { t: 'Noé', r: 'Genèse 2', w: 'Beaucoup d’eau.' },
    ...Object.fromEntries([1, 2, 3, 4].map(e => [`noel-${e}`, { t: `Jésus ${e}`, r: `Luc ${e}` }])),
  },
  people: {
    eve: { n: 'Ève', d: '' },
    noe: { n: 'Noé', d: '' },
    jesus: { n: 'Jésus', d: '' },
  },
}
const catalog = buildCatalog(index, titles)

describe('the catalogue of the children’s stories', () => {
  it('numbers the stories through all the series and reads them in one language', () => {
    expect(catalog.stories.map(({ index, id }) => `${index} ${id}`).slice(0, 3)).toEqual([
      '0 commencements-1',
      '1 commencements-2',
      '2 noel-1',
    ])
    expect(catalog.stories[1]).toMatchObject({ title: 'Noé', warning: 'Beaucoup d’eau.' })
    expect(catalog.people[0].entity).toBe('Eve@Gen.3.20')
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

  it('counts the words said, those of a hidden passage too', () => {
    const page =
      'Il part<sensible>, il tombe</sensible>. Puis <sensible> « Aïe\u00a0! » </sensible> rien.'
    const said = (hidden: boolean) =>
      [0, 1, 2, 4, 5, 7, 9, 99].map(words => {
        const parts = splitSaid(splitPage(page, [], hidden), saidLength(page, words, hidden))
        return parts.flatMap(part => (part.said ? part.text : [])).join('')
      })
    expect(said(false)).toEqual([
      '',
      'Il',
      'Il part,',
      'Il part, il tombe.',
      'Il part, il tombe. Puis',
      'Il part, il tombe. Puis  « Aïe',
      'Il part, il tombe. Puis  « Aïe\u00a0! »',
      'Il part, il tombe. Puis  « Aïe\u00a0! »  rien.',
    ])
    expect(said(true)).toEqual([
      '',
      'Il',
      'Il part',
      'Il part.',
      'Il part. Puis',
      'Il part. Puis',
      'Il part. Puis',
      'Il part. Puis rien.',
    ])
  })

  it('reads when each word is said', () => {
    expect(wordTimes([[10, 7], [30]])).toEqual([[0.5, 0.85], [2.35]])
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

  it('covers a stretch with narrow bands that overlap, and leaves none of its line out', () => {
    const [, segment] = layout.segments
    const top = segment.from.y - 30
    const height = segment.to.y - segment.from.y + 60
    // The density of a phone 1080 pixels wide: edges on its pixels fall between two points.
    const density = 2.8125
    const tiles = stretchTiles(segment, {
      top,
      height,
      band: 80,
      reach: 27,
      overlap: 1 / density,
      round: size => Math.round(size * density) / density,
    })
    for (const { width, height } of tiles) {
      expect([width, height]).toEqual([Math.trunc(width), Math.trunc(height)])
    }
    tiles.slice(1).forEach((tile, index) => {
      const over = tiles[index].top + tiles[index].height - tile.top
      expect(over * density).toBeGreaterThan(0.99)
      expect(over).toBeLessThan(1.5)
      expect(tiles[index].top + tiles[index].drawn).toBeCloseTo(tile.top, 6)
    })
    expect(tiles.at(-1)!.top + tiles.at(-1)!.height).toBeGreaterThanOrEqual(top + height - 0.5)
    for (let step = 0; step <= 200; step++) {
      const { x, y } = pointOnSegment(segment.from, segment.to, step / 200)
      for (const tile of tiles) {
        if (y < tile.top - 21 || y > tile.top + tile.height + 21) continue
        expect(tile.left).toBeLessThanOrEqual(Math.max(0, x - 21))
        expect(tile.left + tile.width).toBeGreaterThanOrEqual(x + 21)
      }
    }
    const drawn = tiles.reduce((sum, tile) => sum + tile.width * tile.height, 0)
    expect(drawn).toBeLessThan((390 * height) / 2)
  })

  it('walks at an even pace from one medallion to the next', () => {
    const { xs, ys, length } = walkTable(layout.segments[1], 16)
    const steps = xs
      .slice(1)
      .map((x, index) => Math.hypot(x - xs[index], ys[index + 1] - ys[index]))
    for (const step of steps) expect(step).toBeCloseTo(length / 16, -1)
  })
})

describe('the files', () => {
  const files: KidsFiles = {
    'a/ane': ['aaaaaaaaaaaa', 5],
    't/noel-3': ['bbbbbbbbbbbb', 10, 'AA=='],
    'p/noel-3-2': ['cccccccccccc', 20],
    'p/moise-desert-12-1': ['dddddddddddd', 30],
  }

  it('groups the pages by series and the rest together', () => {
    const packs = packsOf(files)
    expect(Object.keys(packs).sort()).toEqual([BASE_PACK, 'moise-desert', 'noel'])
    expect(packs[BASE_PACK]).toEqual({ names: ['a/ane', 't/noel-3'], bytes: 15 })
  })

  it('names a file by its hash, and reads the name back', () => {
    for (const [name, [hash]] of Object.entries(files)) {
      const key = fileKey(name, hash)
      const file = key.slice(key.lastIndexOf('/') + 1)
      expect(readFileName(name.slice(0, name.lastIndexOf('/')), file)).toEqual({ name, hash })
    }
    expect(readFileName('p', 'noel-3-2.cccccccccccc.avif.partial')).toBeUndefined()
  })

  it('opens only the files of its own format and version', () => {
    expect(parseKids('{"format":"bible-strong-kids","version":1}')).toBeTruthy()
    expect(parseKids('{"format":"bible-strong-kids","version":2}')).toBeUndefined()
    expect(parseKids('<html>')).toBeUndefined()
  })
})
