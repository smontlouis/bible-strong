import type { BookIntroductionDocument } from '@bible-strong/resource-domain/contracts/bookIntroductionContract'

// Shared by the tests of the Book introduction pages.

/** The introduction of John as the Resource API publishes it, cut to what the tests read. */
export const johnIntroduction = (
  overrides: Partial<BookIntroductionDocument> = {}
): BookIntroductionDocument => ({
  version: 'book-intro-1',
  book: 43,
  language: 'fr',
  lead: 'Jean est le quatrième Évangile, le témoignage d’un disciple sur Jésus.',
  who: {
    short: 'Le disciple bien-aimé, Jean selon la tradition',
    text: null,
    note: 'Le livre ne nomme pas son auteur.',
    views: [
      { claim: 'Ce disciple est l’apôtre Jean.', grounds: 'Le témoignage ancien le dit.' },
      { claim: 'C’est un autre disciple.', grounds: 'Le livre le garde anonyme.' },
    ],
  },
  forWhom: { short: 'Des croyants et des chercheurs', text: 'Le livre ne nomme pas ses destinataires.' },
  when: {
    short: 'Probablement à la fin du Ier siècle',
    story: 'Le livre raconte le ministère public de Jésus.',
    views: [
      { claim: 'Vers 85-95 apr. J.-C.', detail: 'La tradition ancienne.' },
      { claim: 'Avant 70 apr. J.-C.', detail: 'Le temple debout.' },
    ],
  },
  why: {
    short: 'Pour que l’on croie',
    text: 'Le livre le dit lui-même.',
    setting: 'La situation précise reste incertaine.',
    quote: { chapter: 20, start: 31, end: 31 },
  },
  outline: [
    { start: { chapter: 1, verse: 1 }, title: 'La Parole faite chair', summary: 'Avant toute chose.' },
    { start: { chapter: 1, verse: 19 }, title: 'Premiers témoins', summary: 'Jean-Baptiste.' },
    { start: { chapter: 5, verse: 1 }, title: 'Signes et conflit', summary: 'De fête en fête.' },
    { start: { chapter: 21, verse: 1 }, title: 'Au bord du lac', summary: 'En Galilée.' },
  ],
  themes: [
    {
      title: 'Croire pour avoir la vie',
      text: 'Tout le livre appelle à croire.',
      chapters: [
        { book: 43, chapter: 3 },
        { book: 1, chapter: 1 },
      ],
    },
  ],
  people: [
    { id: 'Jesus@Isa.7.14-Rev', name: 'Jésus' },
    { id: 'Nicodemus@Jhn.3.1-', name: 'Nicodème' },
  ],
  places: [{ id: 'Jerusalem@Gen.14.18-Rev', name: 'Jérusalem' }],
  events: [
    { slug: 'the-crucifixion', title: 'La crucifixion', dates: '31 AD', chapter: 19 },
    { slug: 'wedding-feast-at-cana', title: 'Fête de mariage à Cana', dates: '27 AD', chapter: 2 },
  ],
  writing: null,
  hero: { kind: 'event', id: 'washing-the-disciples-feet', label: 'Lavage des pieds des disciples' },
  reflection: 'Qu’est-ce qui, pour vous, fait passer de voir à croire ?',
  genre: {
    id: 'gospel',
    name: 'Évangile',
    lead: 'Un Évangile raconte la vie de Jésus.',
    read: ['Lisez un Évangile en entier.'],
    views: null,
    books: [40, 41, 42, 43],
  },
  ...overrides,
})
