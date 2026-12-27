import { afterEach, beforeEach, expect, it, vi } from 'vitest'

vi.mock('../resources/keptLikeAPage', () => ({ keptLikeAPage: {} }))
// A server function is its handler here: the tests call it as the route does.
vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      validator: () => builder,
      handler: (handle: (context: { data: unknown }) => unknown) => handle,
    }
    return builder
  },
}))

const FILE = { format: 'bible-strong-kids', version: 1 }
const FILES: Record<string, unknown> = {
  'catalog.json': {
    ...FILE,
    index: { hash: 'i1' },
    texts: Object.fromEntries(
      ['fr', 'en'].map(language => [language, { titles: { hash: 't1' }, stories: { hash: 's1' } }])
    ),
  },
  'index/i1.json': {
    ...FILE,
    series: [{ k: 'commencements', h: [{ e: 4, a: 8, m: 3, n: 1, c: 1, g: [0] }] }],
    people: [{ s: 'cain', u: 'Cain@Gen.4.1' }],
    periods: [{ bg: [{ s: ['commencements'] }] }],
    files: {
      'p/commencements-4-1': ['aaa'],
      't/commencements-4': ['bbb'],
      'v/cain': ['ccc'],
    },
  },
  'titles/fr/t1.json': {
    ...FILE,
    periods: [{ t: 'Au commencement', d: '' }],
    series: { commencements: 'Les commencements' },
    stories: { 'commencements-4': { t: 'Caïn et Abel', r: 'Genèse 4:1-16' } },
    people: { cain: { n: 'Caïn', d: 'Le fils aîné' } },
  },
  'titles/en/t1.json': {
    ...FILE,
    periods: [{ t: 'In the beginning', d: '' }],
    series: { commencements: 'Beginnings' },
    stories: { 'commencements-4': { t: 'Cain and Abel', r: 'Genesis 4:1-16' } },
    people: { cain: { n: 'Cain', d: 'The eldest son' } },
  },
  'stories/fr/s1.json': {
    ...FILE,
    stories: { 'commencements-4': { p: ['Caïn part.'], q: 'Et toi ?', x: [['cain', 'Caïn']] } },
    people: {},
  },
}

let asked: string[] = []
let release: (() => void)[] = []

beforeEach(() => {
  vi.resetModules()
  asked = []
  release = []
  vi.stubGlobal('fetch', async (address: string) => {
    const path = address.replace(/^.*\/kids\//u, '')
    asked.push(path)
    return Response.json(FILES[path] ?? null, { status: FILES[path] ? 200 : 404 })
  })
})

afterEach(() => vi.unstubAllGlobals())

const load = async () => import('./kids.functions')

it('reads a story, its pictures and where it is told', async () => {
  const { loadKidsStoryPage } = await load()
  const page = await loadKidsStoryPage({ data: { language: 'fr', slug: 'cain-et-abel' } })
  expect(page).toMatchObject({
    title: 'Caïn et Abel',
    path: '/kids/fr/cain-et-abel',
    referencePath: '/bible/lsg/gen/4/1-16',
    pages: [{ picture: expect.stringMatching(/\/files\/p\/commencements-4-1\.aaa\.avif$/u) }],
    sharePicture: expect.stringMatching(/\/share\/commencements-4\.aaa\.jpg$/u),
    people: [{ path: '/kids/fr/people/cain', name: 'Caïn' }],
  })
})

it('keeps the files once read, and asks for them again when a read failed', async () => {
  const { loadKidsHomePage } = await load()
  const home = () => loadKidsHomePage({ data: { language: 'fr' } })
  const titles = FILES['titles/fr/t1.json']
  delete FILES['titles/fr/t1.json']
  await expect(home()).rejects.toThrow('KIDS_FILE_UNAVAILABLE')
  FILES['titles/fr/t1.json'] = titles
  await home()
  const reads = asked.length
  await home()
  expect(asked).toHaveLength(reads)
})

it('never makes a page wait for the reads of another', async () => {
  const answer = globalThis.fetch as unknown as (address: string) => Promise<Response>
  let held = true
  vi.stubGlobal('fetch', async (address: string) => {
    // The first page's reads never end, as when its reader has left.
    if (held && address.includes('/index/')) await new Promise<void>(done => release.push(done))
    return answer(address)
  })
  const { loadKidsHomePage } = await load()
  const first = loadKidsHomePage({ data: { language: 'fr' } })
  await vi.waitFor(() => expect(release).toHaveLength(1))
  held = false
  await expect(loadKidsHomePage({ data: { language: 'fr' } })).resolves.toMatchObject({
    storyCount: 1,
  })
  release[0]!()
  await first
})

it('leads from a chapter and from a person of the atlas', async () => {
  const { readKidsStoriesOfChapter, readKidsPersonOfEntity } = await load()
  const stories = await readKidsStoriesOfChapter('fr', { book: 1, chapter: 4 })
  expect(stories.map(({ path }) => path)).toEqual(['/kids/fr/cain-et-abel'])
  expect(await readKidsStoriesOfChapter('fr', { book: 1, chapter: 5 })).toEqual([])
  expect(await readKidsPersonOfEntity('en', 'Cain@Gen.4.1')).toMatchObject({
    path: '/kids/en/people/cain',
    storyCount: 1,
  })
  expect(await readKidsPersonOfEntity('en', 'Nobody@Gen.1.1')).toBeUndefined()
})
