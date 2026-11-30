import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { Effect } from 'effect'
import { BOOK_INTRODUCTION_VERSION } from '@bible-strong/resource-domain/contracts/bookIntroductionContract'
import { makeResourceWebHandler } from '../app'
import {
  BookIntroductionNotFound,
  type BookIntroductionsRepositoryService,
} from '../../domain/bookIntroductions'

const document = {
  version: BOOK_INTRODUCTION_VERSION,
  book: 64,
  language: 'fr',
  lead: 'Un court billet de l’ancien à Gaïus.',
  who: { short: 'L’ancien', text: 'L’auteur se nomme l’ancien.', note: null, views: null },
  forWhom: { short: 'Gaïus', text: 'Un ami fidèle.' },
  when: {
    short: 'Fin du Ier siècle',
    story: 'Une situation d’Église.',
    views: [{ claim: 'Vers 90 apr. J.-C.', detail: 'Par la tradition.' }],
  },
  why: {
    short: 'Encourager l’accueil',
    text: 'Pour soutenir Gaïus.',
    setting: 'Des frères itinérants.',
    quote: null,
  },
  outline: [{ start: { chapter: 1, verse: 1 }, title: 'Salut', summary: 'L’ancien salue Gaïus.' }],
  themes: [{ title: 'La vérité', text: 'Elle se voit.', chapters: [{ book: 64, chapter: 1 }] }],
  people: [{ id: 'Gaius@3Jn.1.1', name: 'Gaïus' }],
  places: [],
  events: [],
  writing: null,
  hero: null,
  reflection: null,
}

const repository = (found: unknown): BookIntroductionsRepositoryService => ({
  findIntroduction: input =>
    input.book === 64 && input.language === 'fr'
      ? Effect.succeed({ revision: 'book-introductions-1', document: found })
      : Effect.fail(new BookIntroductionNotFound()),
})

const request = (path: string, bookIntroductions?: BookIntroductionsRepositoryService) => {
  const web = makeResourceWebHandler(
    undefined,
    undefined,
    bookIntroductions ? { bookIntroductions } : {}
  )
  return web.handler(new Request(`http://resources.test${path}`)).finally(() => web.dispose())
}

describe('book introductions api', () => {
  it('answers the introduction of a book in a language', async () => {
    const response = await request('/v1/book-introductions/fr/64', repository(document))
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), {
      book: 64,
      language: 'fr',
      revision: 'book-introductions-1',
      introduction: document,
    })
  })

  it('answers 404 for a book without an introduction', async () => {
    const response = await request('/v1/book-introductions/en/64', repository(document))
    assert.equal(response.status, 404)
    assert.equal((await response.json()).code, 'BOOK_INTRODUCTION_NOT_FOUND')
  })

  it('refuses a book outside the canon and an unknown language', async () => {
    assert.equal((await request('/v1/book-introductions/fr/67', repository(document))).status, 400)
    assert.equal((await request('/v1/book-introductions/de/1', repository(document))).status, 400)
  })

  it('answers 503 while no publication is active', async () => {
    const response = await request('/v1/book-introductions/fr/64')
    assert.equal(response.status, 503)
    assert.equal((await response.json()).code, 'BOOK_INTRODUCTIONS_PUBLICATION_INACTIVE')
  })

  it('answers 500 rather than serve a stored document the domain refuses', async () => {
    const response = await request(
      '/v1/book-introductions/fr/64',
      repository({ ...document, lead: '' })
    )
    assert.equal(response.status, 500)
  })
})
