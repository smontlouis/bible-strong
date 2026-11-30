import { describe, expect, it } from 'vitest'
import {
  bibleBookPart,
  buildBibleIntroductionView,
  orderIntroductionEvents,
  outlineRanges,
  type BibleIntroductionInput,
  timelineDateParts,
} from './bibleIntroduction'
import { johnIntroduction } from './bibleIntroduction.fixture'
import { personPlaceholder } from './entityPlaceholders'
import { bibleIntroductionAlternates, buildBibleIntroductionHead } from './bibleIntroductionHead'

const JOHN_CHAPTERS = Array.from({ length: 21 }, (_, index) => index + 1)
const CANON = Array.from({ length: 66 }, (_, index) => index + 1)

const view = (overrides: Partial<BibleIntroductionInput> = {}) =>
  buildBibleIntroductionView({
    versionId: 'LSG',
    language: 'fr',
    book: 43,
    document: johnIntroduction(),
    chapters: JOHN_CHAPTERS,
    books: CANON,
    portrait: (uniqueName, size) =>
      uniqueName.startsWith('Jesus') || uniqueName.startsWith('Jerusalem')
        ? `https://media.example/${uniqueName}/${size}.webp`
        : undefined,
    painting: (slug, size) =>
      slug === 'wedding-feast-at-cana' || slug === 'washing-the-disciples-feet'
        ? `https://media.example/${slug}/${size}.webp`
        : undefined,
    quote: { text: 'Mais ces choses ont été écrites afin que vous croyiez.', versionId: 'LSG' },
    ...overrides,
  })

describe('Book introduction page', () => {
  it('opens on the book, its original title, its chapters and its genre', () => {
    const page = view()
    expect(page).toMatchObject({
      kind: 'introduction',
      bookName: 'Jean',
      originalTitle: { title: 'Κατὰ Ἰωάννην', lang: 'grc', dir: 'ltr' },
      part: 'gospels',
      chaptersLabel: '21 chapitres',
      hero: { caption: 'Lavage des pieds des disciples' },
      genre: { name: 'Évangile', booksLabel: 'Les 4 livres de ce genre' },
    })
    expect(page.hero?.picture.srcSet).toContain('768w')
    expect(view({ book: 1, document: johnIntroduction({ book: 1 }) }).originalTitle).toEqual({
      title: 'בראשית',
      lang: 'he',
      dir: 'rtl',
    })
  })

  it('gives several understandings where Christians disagree, by their claim', () => {
    const page = view()
    expect(page.who.views?.map(item => item.claim)).toEqual([
      'Ce disciple est l’apôtre Jean.',
      'C’est un autre disciple.',
    ])
    expect(page.who.note).toBe('Le livre ne nomme pas son auteur.')
    expect(page.when.views).toHaveLength(2)
    // A plain author has a text and no understandings.
    const plain = view({
      document: johnIntroduction({
        who: { short: 'Paul', text: 'Paul l’écrit de sa main.', note: null, views: null },
      }),
    })
    expect(plain.who).toEqual({ short: 'Paul', text: 'Paul l’écrit de sa main.' })
  })

  it('links the genre to the introductions of its other books', () => {
    const books = view().genre?.books ?? []
    expect(books.map(book => book.name)).toEqual(['Matthieu', 'Marc', 'Luc', 'Jean'])
    expect(books[0]?.path).toBe('/bible/lsg/matt/introduction')
    expect(books[3]).toEqual({ name: 'Jean', current: true })
    // A version that does not carry a book of the genre does not link it.
    expect(view({ books: [43] }).genre?.books[0]?.path).toBeUndefined()
  })

  it('quotes the book’s own words in the Bible being read', () => {
    expect(view().why.quote).toEqual({
      text: 'Mais ces choses ont été écrites afin que vous croyiez.',
      reference: 'Jean 20:31 (LSG)',
      path: '/bible/lsg/john/20/31',
    })
    expect(view({ quote: undefined }).why.quote).toBeUndefined()
    // Quoted from another Bible, it names it and links nowhere.
    expect(
      view({ versionId: 'BHG', quote: { text: 'Mais ces choses', versionId: 'LSG' } }).why.quote
    ).toEqual({ text: 'Mais ces choses', reference: 'Jean 20:31 (LSG)' })
  })

  it('links people and places to the atlas, with their portraits or the clay figure', () => {
    const page = view()
    expect(page.people).toEqual([
      {
        name: 'Jésus',
        path: '/atlas/fr/Jesus@Isa.7.14-Rev',
        picture: 'https://media.example/Jesus@Isa.7.14-Rev/w256.webp',
      },
      {
        name: 'Nicodème',
        path: '/atlas/fr/Nicodemus@Jhn.3.1-',
        picture: personPlaceholder('Nicodemus@Jhn.3.1-'),
      },
    ])
    // The same name always picks the same of the five figures, as in the app.
    expect(personPlaceholder('Nicodemus@Jhn.3.1-')).toMatch(
      /^\/images\/entity-avatars\/male-[1-5]\.webp$/
    )
    expect(page.places[0]?.picture).toBe('https://media.example/Jerusalem@Gen.14.18-Rev/w768.webp')
  })

  it('splits the book into its stages, each linked to where it starts', () => {
    const page = view()
    expect(page.outlineTitle).toBe('Le livre en 4 étapes')
    expect(page.outline.map(stage => [stage.range, stage.weight, stage.path])).toEqual([
      ['1', 1, '/bible/lsg/john/1'],
      ['1–4', 4, '/bible/lsg/john/1#v19'],
      ['5–20', 16, '/bible/lsg/john/5'],
      ['21', 1, '/bible/lsg/john/21'],
    ])
    expect(outlineRanges(johnIntroduction().outline, 21)).toEqual([
      { from: 1, to: 1 },
      { from: 1, to: 4 },
      { from: 5, to: 20 },
      { from: 21, to: 21 },
    ])
  })

  it('numbers the stages of a book of one chapter by verse', () => {
    const page = view({
      book: 65,
      chapters: [1],
      document: johnIntroduction({
        book: 65,
        outline: [
          { start: { chapter: 1, verse: 1 }, title: 'Salutation', summary: 'Jude salue.' },
          { start: { chapter: 1, verse: 4 }, title: 'Le danger', summary: 'Des intrus.' },
        ],
      }),
    })
    expect(page.chaptersLabel).toBe('1 chapitre')
    expect(page.outline.map(stage => stage.range)).toEqual(['1:1', '1:4'])
    expect(page.start).toEqual({ label: 'Commencer Jude 1', path: '/bible/lsg/jude/1' })
  })

  it('leaves unlinked a chapter the version does not carry', () => {
    const page = view({ chapters: JOHN_CHAPTERS.filter(chapter => chapter !== 21) })
    expect(page.outline[3]?.path).toBeUndefined()
    // A position with no equivalent in the version is not linked either.
    expect(view({ toPage: () => undefined }).outline[0]?.path).toBeUndefined()
  })

  it('follows the numbering of the version', () => {
    const shifted = view({
      toPage: position => ({ chapter: position.chapter, verse: position.verse + 1 }),
    })
    expect(shifted.outline[1]?.path).toBe('/bible/lsg/john/1#v20')
    expect(shifted.why.quote?.reference).toBe('Jean 20:32 (LSG)')
  })

  it('tells the book’s own time in order, each event with its chapter', () => {
    const page = view()
    expect(page.events.map(event => [event.title, event.dates, event.chapter, event.gap])).toEqual([
      [
        'Fête de mariage à Cana',
        '27 ap. J.-C.',
        { label: 'Jean 2', path: '/bible/lsg/john/2' },
        undefined,
      ],
      [
        'La crucifixion',
        '31 ap. J.-C.',
        { label: 'Jean 19', path: '/bible/lsg/john/19' },
        'environ 4 ans plus tard',
      ],
    ])
    expect(page.events[0]).toMatchObject({
      path: '/timeline/fr/wedding-feast-at-cana',
      picture: 'https://media.example/wedding-feast-at-cana/w768.webp',
    })
    expect(page.events[1]?.picture).toBeUndefined()
  })

  it('shows only the gaps that count on a long span', () => {
    const events = orderIntroductionEvents(
      [
        { slug: 'a', title: 'A', dates: '2000 BC', chapter: 1 },
        { slug: 'b', title: 'B', dates: '1990 BC', chapter: 2 },
        { slug: 'c', title: 'C', dates: '1850 BC', chapter: 3 },
      ],
      'en'
    )
    expect(events.map(event => event.gap)).toEqual([undefined, undefined, 'about 140 years later'])
  })

  it('keeps the themes’ chapters of the book itself', () => {
    expect(view().themes[0]?.chapters).toEqual([{ label: 'Jean 3', path: '/bible/lsg/john/3' }])
  })

  it('reads without the optional parts', () => {
    const page = view({
      document: johnIntroduction({
        hero: null,
        genre: undefined,
        reflection: null,
        events: [],
        people: [],
        places: [],
        themes: [],
        writing: null,
        why: { short: 'Pourquoi', text: 'Pour croire.', setting: 'Incertain.', quote: null },
        when: {
          short: 'Vers 90',
          story: 'Le ministère de Jésus.',
          views: [{ claim: 'Vers 90 apr. J.-C.', detail: 'Selon la tradition.' }],
        },
      }),
    })
    expect(page.hero).toBeUndefined()
    expect(page.genre).toBeUndefined()
    expect(page.reflection).toBeUndefined()
    expect(page.why.quote).toBeUndefined()
    expect(page.events).toEqual([])
    expect(page.when.views).toHaveLength(1)
  })

  it('dates the writing of the book when the timeline does', () => {
    const page = view({
      document: johnIntroduction({
        writing: { slug: 'john-written', title: 'Jean écrit', dates: '85-95 AD' },
      }),
    })
    expect(page.when.writing).toEqual({
      label: 'La Frise date l’écriture : 85–95 ap. J.-C. (Jean écrit)',
      path: '/timeline/fr/john-written',
    })
  })

  it('leads to the first chapter and to the neighbouring books’ introductions', () => {
    const page = view()
    expect(page.start).toEqual({ label: 'Commencer Jean 1', path: '/bible/lsg/john/1' })
    expect(page.previous).toEqual({ book: 42, name: 'Luc', path: '/bible/lsg/luke/introduction' })
    expect(page.next).toEqual({ book: 44, name: 'Actes', path: '/bible/lsg/acts/introduction' })
    // The first book has none before it; a version of the New Testament starts with Matthew.
    expect(view({ book: 1, document: johnIntroduction({ book: 1 }) }).previous).toBeUndefined()
    expect(view({ book: 40, books: CANON.filter(book => book >= 40) }).previous).toBeUndefined()
  })

  it('reads in English', () => {
    const page = view({
      versionId: 'KJV',
      language: 'en',
      quote: { text: 'But these', versionId: 'KJV' },
    })
    expect(page.bookName).toBe('John')
    expect(page.chaptersLabel).toBe('21 chapters')
    expect(page.start.label).toBe('Start John 1')
    expect(page.events[0]?.path).toBe('/timeline/en/wedding-feast-at-cana')
  })

  it('takes the colours of its part of the Bible', () => {
    expect([1, 6, 19, 23, 40, 45, 66].map(bibleBookPart)).toEqual([
      'pentateuch',
      'history',
      'poetry',
      'prophets',
      'gospels',
      'letters',
      'revelation',
    ])
  })
})

describe('Book introduction head', () => {
  const linkOf = (head: ReturnType<typeof buildBibleIntroductionHead>, rel: string) =>
    head.links.filter(link => link.rel === rel)

  it('is titled by the book and canonical in its version', () => {
    const head = buildBibleIntroductionHead(view())
    expect(head.meta).toContainEqual({
      title: 'Jean – introduction : auteur, date, plan et thèmes (LSG)',
    })
    expect(linkOf(head, 'canonical')).toEqual([
      { rel: 'canonical', href: 'https://bible-strong.app/bible/lsg/john/introduction' },
    ])
    expect(head.meta.some(meta => 'name' in meta && meta.name === 'robots')).toBe(false)
  })

  it('names the reference Bible of its language as canonical from any other version', () => {
    expect(linkOf(buildBibleIntroductionHead(view({ versionId: 'S21' })), 'canonical')).toEqual([
      { rel: 'canonical', href: 'https://bible-strong.app/bible/lsg/john/introduction' },
    ])
    const darby = buildBibleIntroductionHead(view({ versionId: 'DBY', language: 'en' }))
    expect(linkOf(darby, 'canonical')).toEqual([
      { rel: 'canonical', href: 'https://bible-strong.app/bible/kjv/john/introduction' },
    ])
  })

  it('names the other language between the reference Bibles only', () => {
    expect(bibleIntroductionAlternates('LSG', 43)).toEqual({
      fr: '/bible/lsg/john/introduction',
      en: '/bible/kjv/john/introduction',
    })
    expect(bibleIntroductionAlternates('S21', 43)).toBeUndefined()
    const head = buildBibleIntroductionHead(view({ versionId: 'KJV', language: 'en' }))
    expect(linkOf(head, 'alternate').map(link => 'hrefLang' in link && link.hrefLang)).toEqual([
      'fr',
      'en',
      'x-default',
    ])
    expect(linkOf(buildBibleIntroductionHead(view({ versionId: 'S21' })), 'alternate')).toEqual([])
  })

  it('describes the page as an article about the book, under its version', () => {
    const scripts = buildBibleIntroductionHead(view()).scripts.map(script =>
      JSON.parse(script.children)
    )
    expect(scripts[0]).toMatchObject({ '@type': 'BreadcrumbList' })
    expect(scripts[0].itemListElement.map((item: { name: string }) => item.name)).toEqual([
      'Bible',
      'LSG',
      'Jean – introduction',
    ])
    expect(scripts[1]).toMatchObject({
      '@type': 'Article',
      inLanguage: 'fr',
      about: { '@type': 'Book', name: 'Jean' },
    })
  })
})

describe('the dates of the timeline', () => {
  it('set the year or span apart from its era', () => {
    expect(timelineDateParts('27 ap. J.-C.', 'fr')).toEqual({ main: '27', era: 'ap. J.-C.' })
    expect(timelineDateParts('2298–2297 av. J.-C.', 'fr')).toEqual({
      main: '2298–2297',
      era: 'av. J.-C.',
    })
    expect(timelineDateParts('1446 BC', 'en')).toEqual({ main: '1446', era: 'BC' })
  })

  it('keep whole what has another shape', () => {
    expect(timelineDateParts('4 av. J.-C. – 30 ap. J.-C.', 'fr')).toEqual({
      main: '4 av. J.-C. – 30 ap. J.-C.',
    })
    expect(timelineDateParts('Futur', 'fr')).toEqual({ main: 'Futur' })
  })
})

describe('a book introduction read from the interlinear', () => {
  it('links into the interlinear, with the glosses of the page', () => {
    const page = view({ versionId: 'BHG', language: 'en', gloss: 'en', quote: undefined })
    expect(page.gloss).toBe('en')
    expect(page.start.path).toBe('/bible/bhg/interlinear/en/john/1')
    expect(page.themes.flatMap(theme => theme.chapters)[0]?.path).toMatch(
      /^\/bible\/bhg\/interlinear\/en\/john\/\d+/
    )
  })
})
