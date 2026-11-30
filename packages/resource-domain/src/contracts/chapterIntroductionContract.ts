import * as Schema from 'effect/Schema'

/**
 * The introduction of a chapter, as the study assistant (Strobi) shows it before the chapter is
 * read: where the chapter stands, its moments, what to look at, a question to meditate. Written
 * once by the assistant's service and stored there; this resource carries the same documents for
 * reading offline, one per chapter and language.
 *
 * The chapter and the moments' starts are in the `org` numbering, as the assistant's requests.
 * The bounds are the assistant's own (`parseChapterIntro` in `@bible-strong/ai-contract`), so that
 * a document this contract accepts is one the reader accepts from the service.
 */
export const ChapterIntroductionLanguage = Schema.Literal('fr', 'en')
export type ChapterIntroductionLanguage = typeof ChapterIntroductionLanguage.Type

const Bounded = (max: number) => Schema.NonEmptyTrimmedString.pipe(Schema.maxLength(max))

export const ChapterIntroductionKeyword = Schema.Struct({
  code: Schema.String.pipe(Schema.pattern(/^[GH]\d{1,5}[A-Za-z]?$/u)),
  kind: Bounded(12),
  word: Bounded(80),
  original: Bounded(80),
  transliteration: Schema.String.pipe(Schema.maxLength(160)),
  gloss: Schema.String.pipe(Schema.maxLength(200)),
})

export const ChapterIntroductionDocument = Schema.Struct({
  version: Bounded(40),
  book: Schema.Int.pipe(Schema.between(1, 66)),
  chapter: Schema.Int.pipe(Schema.between(1, 150)),
  language: ChapterIntroductionLanguage,
  /** The Bible the introduction was written from. */
  bible: Bounded(40),
  /** Where the chapter stands in its book. */
  before: Bounded(800),
  movements: Schema.Array(
    Schema.Struct({
      start: Schema.Int.pipe(Schema.between(0, 176)),
      title: Bounded(120),
      summary: Bounded(400),
    })
  ).pipe(Schema.minItems(1), Schema.maxItems(6)),
  notice: Schema.Array(
    Schema.Struct({ text: Bounded(400), keyword: Schema.NullOr(ChapterIntroductionKeyword) })
  ).pipe(Schema.minItems(1), Schema.maxItems(3)),
  reflection: Schema.NullOr(Bounded(400)),
  model: Bounded(120),
  createdAt: Bounded(40),
})
export type ChapterIntroductionDocument = typeof ChapterIntroductionDocument.Type

export const decodeChapterIntroductionDocument = Schema.decodeUnknownSync(
  ChapterIntroductionDocument
)

/** What makes a decoded document wrong for its place, or nothing. */
export const chapterIntroductionProblem = (
  document: ChapterIntroductionDocument,
  book: number,
  chapter: number,
  language: ChapterIntroductionLanguage
): string | undefined => {
  if (document.book !== book || document.chapter !== chapter || document.language !== language)
    return 'CHAPTER_INTRODUCTION_IDENTITY'
  for (const [index, movement] of document.movements.entries()) {
    const previous = document.movements[index - 1]
    if (previous && movement.start <= previous.start) return 'CHAPTER_INTRODUCTION_MOVEMENT_ORDER'
  }
  return undefined
}
