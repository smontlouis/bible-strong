import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  BOOK_INTRODUCTION_VERSION,
  bookIntroductionProblem,
  decodeBookIntroductionDocument,
  type BookIntroductionDocument,
} from './bookIntroductionContract'

const document = (overrides: Partial<BookIntroductionDocument> = {}): BookIntroductionDocument => ({
  version: BOOK_INTRODUCTION_VERSION,
  book: 64,
  language: 'fr',
  lead: 'Un court billet de l’ancien à Gaïus.',
  who: { short: 'L’ancien', text: 'L’auteur se nomme l’ancien.', note: null, views: null },
  forWhom: { short: 'Gaïus', text: 'Un ami fidèle qui accueille les frères.' },
  when: {
    short: 'Fin du Ier siècle',
    story: 'Une situation d’Église.',
    views: [{ claim: 'Vers 90 apr. J.-C.', detail: 'Par la tradition.' }],
  },
  why: {
    short: 'Encourager l’accueil',
    text: 'Pour soutenir Gaïus.',
    setting: 'Des missionnaires itinérants.',
    quote: null,
  },
  outline: [
    { start: { chapter: 1, verse: 1 }, title: 'Salut', summary: 'L’ancien salue Gaïus.' },
    {
      start: { chapter: 1, verse: 9 },
      title: 'Diotrèphe',
      summary: 'Un responsable refuse l’accueil.',
    },
  ],
  themes: [
    {
      title: 'La vérité',
      text: 'Elle se voit dans la conduite.',
      chapters: [{ book: 64, chapter: 1 }],
    },
  ],
  people: [{ id: 'Gaius@3Jn.1.1', name: 'Gaïus' }],
  places: [],
  events: [],
  writing: { slug: '3-john-written', title: '3 Jean écrit', dates: '90 AD' },
  hero: null,
  reflection: 'Quelle place votre table peut-elle faire ?',
  ...overrides,
})

describe('book introductions', () => {
  it('decodes a document and finds nothing to refuse', () => {
    const decoded = decodeBookIntroductionDocument(document())
    assert.equal(bookIntroductionProblem(decoded, 64, 'fr'), undefined)
  })

  it('refuses a document of another book or language', () => {
    assert.equal(bookIntroductionProblem(document(), 63, 'fr'), 'BOOK_INTRODUCTION_IDENTITY')
    assert.equal(bookIntroductionProblem(document(), 64, 'en'), 'BOOK_INTRODUCTION_IDENTITY')
  })

  it('wants an outline from the first verse, going forward', () => {
    const late = document({
      outline: [{ start: { chapter: 1, verse: 2 }, title: 'T', summary: 'S' }],
    })
    assert.equal(bookIntroductionProblem(late, 64, 'fr'), 'BOOK_INTRODUCTION_OUTLINE_START')
    const back = document({
      outline: [
        { start: { chapter: 1, verse: 1 }, title: 'T', summary: 'S' },
        { start: { chapter: 1, verse: 1 }, title: 'U', summary: 'S' },
      ],
    })
    assert.equal(bookIntroductionProblem(back, 64, 'fr'), 'BOOK_INTRODUCTION_OUTLINE_ORDER')
  })

  it('wants an author, plain or with its understandings', () => {
    const none = document({ who: { short: 'Inconnu', text: null, note: null, views: null } })
    assert.equal(bookIntroductionProblem(none, 64, 'fr'), 'BOOK_INTRODUCTION_WHO')
  })

  it('takes a genre that holds its book, and keeps the first documents without one', () => {
    const genre = {
      id: 'general-letter',
      name: 'Lettre générale',
      lead: 'Une lettre adressée largement.',
      read: ['Cherchez à qui elle parle.'],
      views: null,
      books: [62, 63, 64, 65],
    }
    assert.equal(
      bookIntroductionProblem(decodeBookIntroductionDocument(document({ genre })), 64, 'fr'),
      undefined
    )
    assert.equal(
      bookIntroductionProblem(document({ genre: { ...genre, books: [62] } }), 64, 'fr'),
      'BOOK_INTRODUCTION_GENRE_BOOKS'
    )
    assert.equal(decodeBookIntroductionDocument(document()).genre, undefined)
  })

  it("takes the book's transmission, its witnesses in the order of time", () => {
    const transmission = {
      earliest: { name: 'Codex Sinaiticus', date: 'IVe s.', note: 'Le plus ancien.' },
      canon: [
        {
          source: 'Origène',
          year: 240,
          detail: '« tous ne les tiennent pas »',
          status: 'disputed',
        },
        { source: 'Concile de Carthage', year: 397, detail: null, status: 'received' },
      ],
    } as const
    const decoded = decodeBookIntroductionDocument(document({ transmission }))
    assert.equal(bookIntroductionProblem(decoded, 64, 'fr'), undefined)
    assert.equal(
      bookIntroductionProblem(
        document({ transmission: { ...transmission, canon: [...transmission.canon].reverse() } }),
        64,
        'fr'
      ),
      'BOOK_INTRODUCTION_TRANSMISSION_ORDER'
    )
    assert.throws(() =>
      decodeBookIntroductionDocument({
        ...document(),
        transmission: { ...transmission, canon: [{ ...transmission.canon[0], status: 'maybe' }] },
      })
    )
  })

  it('rejects a verse number outside the Bible and an unknown version', () => {
    assert.throws(() => decodeBookIntroductionDocument({ ...document(), version: 'book-intro-0' }))
    assert.throws(() =>
      decodeBookIntroductionDocument({
        ...document(),
        why: { ...document().why, quote: { chapter: 1, start: 0, end: 2 } },
      })
    )
  })
})
