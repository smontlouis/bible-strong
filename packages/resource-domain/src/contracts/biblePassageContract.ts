import * as Schema from 'effect/Schema'

/**
 * A passage asked by an outside site with its API key (ADR-0130): a reference written as a
 * reader writes it (`Jean 3:16`, `Ps 23`, `John 3:16-18`), the Bible to read it in, and the
 * language the answer names the passage in.
 */
export class BiblePassageQuery extends Schema.Class<BiblePassageQuery>('BiblePassageQuery')({
  ref: Schema.NonEmptyString.pipe(Schema.maxLength(100)),
  /** A version identity or its path slug, in any case: `LSG`, `lsg`, `lxx-fr`. */
  version: Schema.String.pipe(Schema.pattern(/^[A-Za-z0-9][A-Za-z0-9_-]{1,31}$/)),
  /** The language of `reference.label`, French unless asked otherwise. */
  language: Schema.optional(Schema.Literal('fr', 'en')),
}) {}

/** The version identity a passage query names, as the catalog spells it. */
export const biblePassageVersionId = (version: string): string =>
  version.toUpperCase().replaceAll('-', '_')

export class BiblePassageReferenceDto extends Schema.Class<BiblePassageReferenceDto>(
  'BiblePassageReferenceDto'
)({
  /** The passage as the answer names it in the asked language: `Jean 3:16`, `John 3:16-18`. */
  label: Schema.String,
  /** The OSIS reference of the passage: `John.3.16`, `John.3.16-John.3.18`, `Ps.23`. */
  osis: Schema.String,
  book: Schema.Int.pipe(Schema.between(1, 77)),
  chapter: Schema.Int.pipe(Schema.between(1, 200)),
  /** Absent when the reference names a whole chapter. */
  startVerse: Schema.optional(Schema.Int.pipe(Schema.positive())),
  endVerse: Schema.optional(Schema.Int.pipe(Schema.positive())),
}) {}

export class BiblePassageVerseDto extends Schema.Class<BiblePassageVerseDto>(
  'BiblePassageVerseDto'
)({
  number: Schema.Int.pipe(Schema.positive()),
  text: Schema.String,
}) {}

export class BiblePassageVersionDto extends Schema.Class<BiblePassageVersionDto>(
  'BiblePassageVersionDto'
)({
  id: Schema.NonEmptyString,
  revision: Schema.NonEmptyString,
  /** The copyright notice the rights holder asks to show with the text. */
  attribution: Schema.optional(Schema.String),
}) {}

export class BiblePassageDto extends Schema.Class<BiblePassageDto>('BiblePassageDto')({
  reference: BiblePassageReferenceDto,
  version: BiblePassageVersionDto,
  /** The verses of the passage in one paragraph, white space collapsed. */
  text: Schema.String,
  verses: Schema.Array(BiblePassageVerseDto),
  /** The public page of the passage; it opens the installed application (ADR-0082). */
  url: Schema.String,
}) {}
