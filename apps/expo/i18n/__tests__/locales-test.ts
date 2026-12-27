/**
 * Every interface language carries every key of the French and English files, with the same
 * placeholders: a key added in French and English only fails here until the other languages
 * have it (see docs/i18n-translations.md).
 */
import { ACTIVE_LANGUAGES } from '~helpers/languageUtils'
import frTranslation from '../locales/fr/translation.json'
import frBooks from '../locales/fr/translation_book.json'
import enTranslation from '../locales/en/translation.json'
import enBooks from '../locales/en/translation_book.json'
import esTranslation from '../locales/es/translation.json'
import esBooks from '../locales/es/translation_book.json'
import ptTranslation from '../locales/pt/translation.json'
import ptBooks from '../locales/pt/translation_book.json'
import deTranslation from '../locales/de/translation.json'
import deBooks from '../locales/de/translation_book.json'
import itTranslation from '../locales/it/translation.json'
import itBooks from '../locales/it/translation_book.json'
import nlTranslation from '../locales/nl/translation.json'
import nlBooks from '../locales/nl/translation_book.json'

type Messages = Record<string, string>

const LOCALES: Record<string, Record<'translation' | 'translation_book', Messages>> = {
  fr: { translation: frTranslation, translation_book: frBooks },
  en: { translation: enTranslation, translation_book: enBooks },
  es: { translation: esTranslation, translation_book: esBooks },
  pt: { translation: ptTranslation, translation_book: ptBooks },
  de: { translation: deTranslation, translation_book: deBooks },
  it: { translation: itTranslation, translation_book: itBooks },
  nl: { translation: nlTranslation, translation_book: nlBooks },
}

const load = (language: string, file: 'translation' | 'translation_book'): Messages =>
  LOCALES[language][file]

const PLACEHOLDER = /\{\{[^}]+\}\}|\$t\([^)]*\)|<\/?\d+\/?>|%\{[^}]+\}|\[[a-z]+\]/g
const placeholders = (text: string) => (text.match(PLACEHOLDER) ?? []).sort()

const NEW_LANGUAGES = ACTIVE_LANGUAGES.filter(language => language !== 'fr' && language !== 'en')

describe.each(['translation', 'translation_book'] as const)('%s.json', file => {
  const fr = load('fr', file)
  const en = load('en', file)
  const sourceKeys = [...new Set([...Object.keys(fr), ...Object.keys(en)])]

  it.each(NEW_LANGUAGES)('%s has every French and English key and no other', language => {
    const messages = load(language, file)
    expect(sourceKeys.filter(key => !(key in messages))).toEqual([])
    expect(Object.keys(messages).filter(key => !sourceKeys.includes(key))).toEqual([])
  })

  it.each(NEW_LANGUAGES)('%s keeps the placeholders of the English text', language => {
    const messages = load(language, file)
    const mismatches = sourceKeys.filter(key => {
      const source = en[key] || fr[key]
      return (
        source &&
        messages[key] &&
        placeholders(source).join() !== placeholders(messages[key]).join()
      )
    })
    expect(mismatches).toEqual([])
  })
})
