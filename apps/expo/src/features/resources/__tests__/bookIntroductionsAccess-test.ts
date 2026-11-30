import {
  createHttpBookIntroductionsAccess,
  createHybridBookIntroductionsAccess,
} from '../bookIntroductionsAccess'

const introduction = {
  version: 'book-intro-1',
  book: 64,
  language: 'fr',
  lead: 'Un court billet.',
  who: { short: 'L’ancien', text: 'L’auteur se nomme l’ancien.', note: null, views: null },
  forWhom: { short: 'Gaïus', text: 'Un ami fidèle.' },
  when: {
    short: 'Fin du Ier siècle',
    story: 'Une situation.',
    views: [{ claim: 'Vers 90 apr. J.-C.', detail: 'Par la tradition.' }],
  },
  why: { short: 'L’accueil', text: 'Pour soutenir Gaïus.', setting: 'Des frères.', quote: null },
  outline: [{ start: { chapter: 1, verse: 1 }, title: 'Salut', summary: 'L’ancien salue Gaïus.' }],
  themes: [],
  people: [],
  places: [],
  events: [],
  writing: null,
  hero: null,
  reflection: null,
}

const fetcherOf = (response: () => Response) =>
  jest.fn(async () => response()) as unknown as typeof fetch

describe('book introductions access', () => {
  it('reads the introduction of a book in a language', async () => {
    const fetcher = fetcherOf(
      () =>
        new Response(
          JSON.stringify({
            book: 64,
            language: 'fr',
            revision: 'book-introductions-1',
            introduction,
          })
        )
    )
    const access = createHttpBookIntroductionsAccess({ baseUrl: 'https://api.test/', fetcher })
    await expect(access.load(64, 'fr')).resolves.toEqual(introduction)
    expect(((fetcher as unknown as jest.Mock).mock.calls as string[][])[0][0]).toBe(
      'https://api.test/v1/book-introductions/fr/64'
    )
  })

  it('answers null for a book without one, and fails when the service fails', async () => {
    const missing = createHttpBookIntroductionsAccess({
      baseUrl: 'https://api.test',
      fetcher: fetcherOf(() => new Response('{}', { status: 404 })),
    })
    await expect(missing.load(64, 'fr')).resolves.toBeNull()
    const down = createHttpBookIntroductionsAccess({
      baseUrl: 'https://api.test',
      fetcher: fetcherOf(() => new Response('{}', { status: 503 })),
    })
    await expect(down.load(64, 'fr')).rejects.toThrow('BOOK_INTRODUCTION_UNAVAILABLE:503')
  })

  it('reads the offline copy first and falls back on the service', async () => {
    const online = { load: jest.fn(async () => null) }
    const offline = {
      load: jest.fn(async () => {
        throw new Error('corrupt')
      }),
    }
    const access = createHybridBookIntroductionsAccess({
      offline,
      online,
      isInstalled: async () => true,
    })
    await access.load(64, 'fr')
    expect(offline.load).toHaveBeenCalled()
    expect(online.load).toHaveBeenCalled()
  })
})
