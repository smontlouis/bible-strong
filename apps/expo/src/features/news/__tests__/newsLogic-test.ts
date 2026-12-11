import {
  compareVersions,
  markNewsSeen,
  messageToOffer,
  newsBaseline,
  newsExcerpt,
  newsSections,
  newsText,
  readNewsEntry,
  unseenNews,
  visibleNews,
} from '../newsLogic'
import type { NewsEntry } from '../newsTypes'

const entry = (
  id: string,
  kind: NewsEntry['kind'],
  publishedAt: number,
  extra = {}
): NewsEntry => ({
  id,
  kind,
  publishedAt,
  title: { fr: id },
  body: { fr: 'Texte' },
  ...extra,
})

describe('news', () => {
  it('reads the reader language, French when no English was written', () => {
    expect(newsText({ fr: 'Bonjour', en: 'Hello' }, 'en')).toBe('Hello')
    expect(newsText({ fr: 'Bonjour' }, 'en')).toBe('Bonjour')
    expect(newsText({ fr: 'Bonjour', en: 'Hello' }, 'fr')).toBe('Bonjour')
  })

  it('hides entries meant for later app versions and sorts newest first', () => {
    const entries = [
      entry('old', 'update', 1),
      entry('later', 'message', 3, { minVersion: '28.10.0' }),
      entry('now', 'message', 2, { minVersion: '28.3.17' }),
    ]
    expect(visibleNews(entries, '28.3.17').map(item => item.id)).toEqual(['now', 'old'])
    expect(compareVersions('28.10.0', '28.9.9')).toBe(1)
  })

  it('counts as new only what came after the baseline and was not seen', () => {
    const entries = [entry('c', 'update', 30), entry('b', 'message', 20), entry('a', 'update', 10)]
    expect(unseenNews(entries, {}, 15).map(item => item.id)).toEqual(['c', 'b'])
    expect(unseenNews(entries, { c: true }, 15).map(item => item.id)).toEqual(['b'])
    expect(unseenNews(entries, {}, null)).toEqual([])
  })

  it('offers only the latest message, never an older one left unseen', () => {
    const entries = [
      entry('m2', 'message', 20),
      entry('u', 'update', 15),
      entry('m1', 'message', 10),
    ]
    expect(messageToOffer(entries, {}, 0)?.id).toBe('m2')
    expect(messageToOffer(entries, { m2: true }, 0)).toBeUndefined()
    expect(messageToOffer(entries, {}, 25)).toBeUndefined()
  })

  it('starts a new reader now, and a reader of the old sheet at its last entry', () => {
    expect(newsBaseline({ now: 500, legacySeen: [] })).toBe(500)
    expect(newsBaseline({ now: 500, legacySeen: ['100', '300', 'x'] })).toBe(300)
  })

  it('marks entries seen without rewriting what is already seen', () => {
    const seen = { a: true as const }
    expect(markNewsSeen(seen, [entry('a', 'update', 1)])).toBe(seen)
    expect(markNewsSeen(seen, [entry('b', 'update', 1)])).toEqual({ a: true, b: true })
  })

  it('reads a Firestore document, and drops one the page cannot show', () => {
    expect(
      readNewsEntry('28.3.17', {
        kind: 'update',
        publishedAt: 5,
        version: '28.3.17',
        body: { fr: 'x' },
        cover: 'http://insecure',
        updatedAt: 9,
      })
    ).toEqual({
      id: '28.3.17',
      kind: 'update',
      publishedAt: 5,
      version: '28.3.17',
      body: { fr: 'x' },
    })
    expect(readNewsEntry('x', { kind: 'other', publishedAt: 5, body: { fr: 'x' } })).toBeUndefined()
    expect(
      readNewsEntry('x', { kind: 'message', publishedAt: 5, body: { fr: 'x' } })
    ).toBeUndefined()
  })

  it('gives a message excerpt as plain text', () => {
    expect(newsExcerpt('## Titre\n\nBonjour **à tous** !\n\n- [Jean 3:16](/bible)\n> Amen')).toBe(
      'Bonjour à tous ! Jean 3:16 Amen'
    )
  })
})

describe('newsSections', () => {
  it('tags each section of an update, whatever its language', () => {
    expect(
      newsSections('Intro\n\n### Nouveautés\n- a\n\n### Fixes\n- b\n### Autre chose\n- c')
    ).toEqual([
      { body: 'Intro' },
      { heading: 'Nouveautés', kind: 'new', body: '- a' },
      { heading: 'Fixes', kind: 'fix', body: '- b' },
      { heading: 'Autre chose', kind: undefined, body: '- c' },
    ])
    expect(newsSections('### Améliorations\n- x')[0].kind).toBe('improvement')
    expect(newsSections('Juste du texte')).toEqual([{ body: 'Juste du texte' }])
  })
})
