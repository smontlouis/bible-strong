import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { Effect } from 'effect'

import { BibleChapterNotFound, type BibleChapterRepositoryService } from '../../domain/bibleChapter'
import { biblePassageUrl, parseBiblePassageReference } from '../../domain/biblePassage'
import { makeResourceWebHandler } from '../app'

const presentation = { startTags: [], layout: [], notes: [], headings: [] }

const chapterOf = (versionId: string, book: number, chapter: number) => ({
  versionId,
  book,
  chapter,
  revision: `${versionId.toLowerCase()}-revision`,
  textRevision: `${versionId.toLowerCase()}-text`,
  attribution:
    versionId === 'NIV' ? '© NIV 1973, 1978, 1984, 2011 Biblica' : '1910 — Public Domain',
  verses: [
    { number: 15, text: 'afin que quiconque croit\nen lui ait la vie éternelle.', presentation },
    {
      number: 16,
      text: 'Car Dieu a tant aimé le monde  qu’il a donné son Fils unique,',
      presentation,
    },
    { number: 17, text: 'Dieu, en effet, n’a pas envoyé son Fils', presentation },
    // A verse the manuscripts omit, kept as a row with its bracket only.
    { number: 18, text: ' ] ', presentation },
  ],
})

const asked: unknown[] = []
const repository: BibleChapterRepositoryService = {
  findActiveChapter: input => {
    asked.push(input)
    return input.book === 43 && input.chapter === 3
      ? Effect.succeed(chapterOf(input.versionId, input.book, input.chapter))
      : Effect.fail(new BibleChapterNotFound(input))
  },
  findActiveCoverage: () => Effect.die('unused'),
  findActivePericopes: () => Effect.die('unused'),
  findActiveVerseTexts: () => Effect.die('unused'),
}

const request = async (query: string) => {
  const web = makeResourceWebHandler(repository)
  try {
    return await web.handler(new Request(`http://resources.test/v1/embed/passage?${query}`))
  } finally {
    await web.dispose()
  }
}

describe('passage references read for an outside site', () => {
  it('reads French and English references as one passage of one chapter', () => {
    assert.deepEqual(parseBiblePassageReference('Jean 3:16'), {
      book: 43,
      chapter: 3,
      startVerse: 16,
      endVerse: 16,
    })
    assert.deepEqual(parseBiblePassageReference('John 3:16-18'), {
      book: 43,
      chapter: 3,
      startVerse: 16,
      endVerse: 18,
    })
    assert.deepEqual(parseBiblePassageReference('Psaume 23'), { book: 19, chapter: 23 })
    assert.deepEqual(parseBiblePassageReference('1 Jean 4.8'), {
      book: 62,
      chapter: 4,
      startVerse: 8,
      endVerse: 8,
    })
  })

  it('refuses what it cannot read as one passage of one chapter', () => {
    assert.equal(parseBiblePassageReference('bonjour'), 'unreadable')
    assert.equal(parseBiblePassageReference('Jean 3:16; Romains 8:28'), 'several-passages')
    assert.equal(parseBiblePassageReference('Jean 3:16-4:2'), 'several-chapters')
  })

  it('links a passage to the page of the public site that opens it', () => {
    assert.equal(
      biblePassageUrl('LSG', { book: 43, chapter: 3, startVerse: 16, endVerse: 16 }),
      'https://bible-strong.app/bible/lsg/john/3/16'
    )
    assert.equal(
      biblePassageUrl('LXX_FR', { book: 62, chapter: 4, startVerse: 7, endVerse: 8 }),
      'https://bible-strong.app/bible/lxx-fr/1john/4/7-8'
    )
    assert.equal(
      biblePassageUrl('NIV', { book: 19, chapter: 23 }),
      'https://bible-strong.app/bible/niv/ps/23'
    )
  })
})

describe('embed passage api', () => {
  it('answers the text of a passage, its notice and its page', async () => {
    const response = await request(`ref=${encodeURIComponent('Jean 3:15-16')}&version=lsg`)
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), {
      reference: {
        label: 'Jean 3:15-16',
        osis: 'John.3.15-John.3.16',
        book: 43,
        chapter: 3,
        startVerse: 15,
        endVerse: 16,
      },
      version: { id: 'LSG', revision: 'lsg-revision', attribution: '1910 — Public Domain' },
      text: 'afin que quiconque croit en lui ait la vie éternelle. Car Dieu a tant aimé le monde qu’il a donné son Fils unique,',
      verses: [
        { number: 15, text: 'afin que quiconque croit en lui ait la vie éternelle.' },
        { number: 16, text: 'Car Dieu a tant aimé le monde qu’il a donné son Fils unique,' },
      ],
      url: 'https://bible-strong.app/bible/lsg/john/3/15-16',
    })
  })

  it('names a French reference in English when asked, and leaves out verses without text', async () => {
    const response = await request(
      `ref=${encodeURIComponent('Jean 3:16-18')}&version=NIV&language=en`
    )
    assert.equal(response.status, 200)
    const body = await response.json()
    assert.equal(body.reference.label, 'John 3:16-18')
    assert.equal(body.version.attribution, '© NIV 1973, 1978, 1984, 2011 Biblica')
    assert.deepEqual(
      body.verses.map((verse: { number: number }) => verse.number),
      [16, 17]
    )
    assert.equal(body.url, 'https://bible-strong.app/bible/niv/john/3/16-18')
  })

  it('answers a whole chapter', async () => {
    const response = await request(`ref=${encodeURIComponent('Jean 3')}&version=LSG`)
    const body = await response.json()
    assert.equal(body.reference.label, 'Jean 3')
    assert.equal(body.reference.startVerse, undefined)
    assert.equal(body.verses.length, 3)
    assert.equal(body.url, 'https://bible-strong.app/bible/lsg/john/3')
  })

  it('refuses an unreadable reference, an unknown Bible and a passage the Bible lacks', async () => {
    const unreadable = await request('ref=bonjour&version=LSG')
    assert.equal(unreadable.status, 400)
    assert.equal((await unreadable.json()).detail, 'The reference names no Bible passage.')

    const unknown = await request(`ref=${encodeURIComponent('Jean 3:16')}&version=XYZ`)
    assert.equal(unknown.status, 404)
    assert.equal((await unknown.json()).code, 'BIBLE_UNSUPPORTED')

    // The parser knows how many chapters and verses a book has.
    const outside = await request(`ref=${encodeURIComponent('Jean 3:40')}&version=LSG`)
    assert.equal(outside.status, 400)

    const missing = await request(`ref=${encodeURIComponent('Jean 3:1')}&version=LSG`)
    assert.equal(missing.status, 404)
    assert.equal((await missing.json()).code, 'BIBLE_VERSES_NOT_FOUND')

    const noChapter = await request(`ref=${encodeURIComponent('Jean 4:1')}&version=LSG`)
    assert.equal(noChapter.status, 404)
  })

  it('ignores the API key a page gives in the query', async () => {
    const response = await request(`ref=${encodeURIComponent('Jean 3:16')}&version=LSG&key=bs_x`)
    assert.equal(response.status, 200)
  })
})
