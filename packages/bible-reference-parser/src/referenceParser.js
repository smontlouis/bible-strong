import { bcv_parser } from '../esm/bcv_parser.js'
import * as de from '../esm/lang/de.js'
import * as en from '../esm/lang/en.js'
import * as es from '../esm/lang/es.js'
import * as fr from '../esm/lang/fr.js'
import * as it from '../esm/lang/it.js'
import * as nl from '../esm/lang/nl.js'
import * as pt from '../esm/lang/pt.js'

export const BIBLE_REFERENCE_PARSER_VERSION = '3.2.0-bible-strong.2'

const languages = { de, en, es, fr, it, nl, pt }

export const createBibleReferenceParser = language => {
  if (!(language in languages)) {
    throw new Error(`BIBLE_REFERENCE_PARSER_LANGUAGE_UNSUPPORTED:${language}`)
  }
  const parser = new bcv_parser(languages[language])
  parser.set_options({
    book_match_strategy: 'strict',
    consecutive_combination_strategy: 'separate',
    sequence_combination_strategy: 'separate',
    passage_existence_strategy: 'bcv',
    testaments: 'ona',
    // German writes « Johannes 3,16 »: the comma separates chapter and verse.
    ...(language === 'de' ? { punctuation_strategy: 'eu' } : {}),
  })

  return {
    language,
    parse: text => parser.parse(text),
    parseWithContext: (text, context) => parser.parse_with_context(text, context),
    lastVerse: (book, chapter) => parser.translations.systems.default.chapters[book]?.[chapter - 1],
  }
}
