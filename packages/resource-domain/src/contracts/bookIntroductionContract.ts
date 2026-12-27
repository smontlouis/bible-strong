import * as Schema from 'effect/Schema'

/**
 * The introduction of a book of the Bible, read before its first chapter: what it is, who wrote it,
 * for whom, when and why (with the several understandings where Christians disagree), its outline,
 * its themes, the people, places and timeline events worth knowing, and a question to meditate.
 *
 * One document per book and language. Verse positions (the outline's starts, the quote of the
 * book's own purpose) are in the `org` numbering, as every verse key the resources exchange; the
 * text itself numbers no verse. People, places and events carry their identities (entity
 * uniqueNames, timeline slugs), for their pictures and pages, and their names in the document's
 * language, so that an introduction reads alone, offline as on the site.
 */
export const BOOK_INTRODUCTION_VERSION = 'book-intro-1'

export const BookIntroductionLanguage = Schema.Literal('fr', 'en')
export type BookIntroductionLanguage = typeof BookIntroductionLanguage.Type

const Text = Schema.NonEmptyString
const BookNumber = Schema.Int.pipe(Schema.between(1, 66))
const Chapter = Schema.Int.pipe(Schema.between(1, 150))
const Verse = Schema.Int.pipe(Schema.between(1, 176))

export const BookIntroductionView = Schema.Struct({ claim: Text, detail: Text })

/** How a witness of the early Church holds a book (`transmission.canon`). */
export const BookTransmissionStatus = Schema.Literal('received', 'disputed', 'absent', 'read')
export type BookTransmissionStatus = typeof BookTransmissionStatus.Type

export const BookIntroductionDocument = Schema.Struct({
  version: Schema.Literal(BOOK_INTRODUCTION_VERSION),
  book: BookNumber,
  language: BookIntroductionLanguage,
  /** Two or three sentences on what the book is. */
  lead: Text,
  /** Plain author: `text`. Debated: `note` (what the book says of itself) and `views`. */
  who: Schema.Struct({
    short: Text,
    text: Schema.NullOr(Text),
    note: Schema.NullOr(Text),
    views: Schema.NullOr(
      Schema.Array(Schema.Struct({ claim: Text, grounds: Text })).pipe(Schema.minItems(2))
    ),
  }),
  forWhom: Schema.Struct({ short: Text, text: Text }),
  /** `story`: the time the book tells; `views`: when it was written, several when debated. */
  when: Schema.Struct({
    short: Text,
    story: Text,
    views: Schema.Array(BookIntroductionView).pipe(Schema.minItems(1)),
  }),
  /** `setting`: the historical situation that called for the book; `quote`: its own stated purpose. */
  why: Schema.Struct({
    short: Text,
    text: Text,
    setting: Text,
    quote: Schema.NullOr(Schema.Struct({ chapter: Chapter, start: Verse, end: Verse })),
  }),
  outline: Schema.Array(
    Schema.Struct({
      start: Schema.Struct({ chapter: Chapter, verse: Verse }),
      title: Text,
      summary: Text,
    })
  ).pipe(Schema.minItems(1)),
  themes: Schema.Array(
    Schema.Struct({
      title: Text,
      text: Text,
      chapters: Schema.Array(Schema.Struct({ book: BookNumber, chapter: Chapter })),
    })
  ),
  /** People by entity uniqueName, with their name in the document's language, most important first. */
  people: Schema.Array(Schema.Struct({ id: Text, name: Text })),
  /** Places by entity uniqueName, with their name. */
  places: Schema.Array(Schema.Struct({ id: Text, name: Text })),
  /**
   * Timeline events of the book's own time (never a prophecy's dates), in the timeline's order, with
   * their title, their dates as the timeline writes them and the first chapter of the book they cite.
   */
  events: Schema.Array(
    Schema.Struct({ slug: Text, title: Text, dates: Text, chapter: Chapter })
  ),
  /** The timeline's event dating the writing of the book, when it has one. */
  writing: Schema.NullOr(Schema.Struct({ slug: Text, title: Text, dates: Text })),
  /** The painting that opens the page, or none (the page opens on the colour of its part). */
  hero: Schema.NullOr(
    Schema.Struct({ kind: Schema.Literal('place', 'event'), id: Text, label: Text })
  ),
  reflection: Schema.NullOr(Text),
  /**
   * The genre of the book (« Lettre de Paul »): what such a book is, how to read it, the books of
   * the genre, and several understandings where Christians disagree about it. Optional: the first
   * publication had none.
   */
  genre: Schema.optional(
    Schema.Struct({
      id: Text,
      name: Text,
      lead: Text,
      read: Schema.Array(Text).pipe(Schema.minItems(1)),
      views: Schema.NullOr(
        Schema.Array(Schema.Struct({ claim: Text, grounds: Text })).pipe(Schema.minItems(2))
      ),
      books: Schema.Array(BookNumber).pipe(Schema.minItems(1)),
    })
  ),
  /**
   * How the book came down to us: its oldest known copy, and how the early Church received it,
   * witness after witness (a list, a council), each as « received », « disputed », « absent » from
   * its list, or to be « read » outside the canon. Optional: written apart from the rest
   * (workflows/book-introductions/transmission) and joined to the document at publication.
   */
  transmission: Schema.optional(
    Schema.Struct({
      earliest: Schema.Struct({ name: Text, date: Text, note: Text }),
      canon: Schema.Array(
        Schema.Struct({
          source: Text,
          year: Schema.Int.pipe(Schema.between(1, 2000)),
          detail: Schema.NullOr(Text),
          status: BookTransmissionStatus,
        })
      ).pipe(Schema.minItems(1)),
    })
  ),
})
export type BookIntroductionDocument = typeof BookIntroductionDocument.Type

export const decodeBookIntroductionDocument = Schema.decodeUnknownSync(BookIntroductionDocument)

/**
 * Why a document cannot be published, beyond its shape: it must belong to the given book and
 * language, its outline must start at the book's first verse and go forward, its quote must not
 * run backwards. Returns nothing when it can.
 */
export const bookIntroductionProblem = (
  document: BookIntroductionDocument,
  book: number,
  language: BookIntroductionLanguage
): string | undefined => {
  if (document.book !== book || document.language !== language) return 'BOOK_INTRODUCTION_IDENTITY'
  const [first, ...rest] = document.outline
  if (!first || first.start.chapter !== 1 || first.start.verse !== 1)
    return 'BOOK_INTRODUCTION_OUTLINE_START'
  let previous = first.start
  for (const stage of rest) {
    if (
      stage.start.chapter < previous.chapter ||
      (stage.start.chapter === previous.chapter && stage.start.verse <= previous.verse)
    )
      return 'BOOK_INTRODUCTION_OUTLINE_ORDER'
    previous = stage.start
  }
  if (document.why.quote && document.why.quote.end < document.why.quote.start)
    return 'BOOK_INTRODUCTION_QUOTE'
  if (!document.who.text && !document.who.views?.length) return 'BOOK_INTRODUCTION_WHO'
  if (document.genre && !document.genre.books.includes(document.book))
    return 'BOOK_INTRODUCTION_GENRE_BOOKS'
  const canon = document.transmission?.canon ?? []
  if (canon.some((witness, index) => index > 0 && witness.year < canon[index - 1]!.year))
    return 'BOOK_INTRODUCTION_TRANSMISSION_ORDER'
  return undefined
}

export class BookIntroductionPath extends Schema.Class<BookIntroductionPath>(
  'BookIntroductionPath'
)({
  language: BookIntroductionLanguage,
  book: Schema.NumberFromString.pipe(Schema.int(), Schema.between(1, 66)),
}) {}

export class BookIntroductionResponseDto extends Schema.Class<BookIntroductionResponseDto>(
  'BookIntroductionResponseDto'
)({
  book: BookNumber,
  language: BookIntroductionLanguage,
  revision: Text,
  introduction: BookIntroductionDocument,
}) {}
