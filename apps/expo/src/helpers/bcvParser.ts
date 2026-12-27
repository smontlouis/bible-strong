import {
  createBibleReferenceParser,
  type BibleReferenceParser,
} from '@bible-strong/bible-reference-parser/reference-parser'

import { getLanguage } from '../../i18n'
import type { ActiveLanguage } from './languageUtils'
import {
  osisToBibleReferenceTarget,
  parseOsisRef,
  type BibleReferenceTarget,
} from './osisReference'

export { osisToBibleReferenceTarget, type BibleReferenceTarget }

export type BcvLanguage = ActiveLanguage

interface OsisAndIndices {
  osis: string
  indices: number[]
  translations: string[]
}

export interface InlineBibleReference {
  text: string
  start: number
  end: number
  target: BibleReferenceTarget
}

// Built on first use: most readers only ever parse in their own language.
const bcvByLanguage: Partial<Record<BcvLanguage, BibleReferenceParser>> = {}

const getBcvParser = (parserLanguage: BcvLanguage = getLanguage()) =>
  (bcvByLanguage[parserLanguage] ??= createBibleReferenceParser(parserLanguage))

/**
 * The languages to try for a reference whose language is unknown, the app's first: French and
 * English read each other's (the resources and Strobi write in both), other languages fall back
 * to English.
 */
export const getReferenceLanguagesToTry = (current: BcvLanguage): BcvLanguage[] =>
  current === 'fr' ? ['fr', 'en'] : current === 'en' ? ['en', 'fr'] : [current, 'en']

const mergeSameChapterSequence = (
  text: string,
  references: InlineBibleReference[]
): InlineBibleReference[] => {
  const merged: InlineBibleReference[] = []

  for (const reference of references) {
    const previous = merged.at(-1)
    const separator = previous ? text.slice(previous.end, reference.start) : ''

    if (
      previous &&
      /^[,\s]+$/.test(separator) &&
      previous.target.book === reference.target.book &&
      previous.target.chapter === reference.target.chapter
    ) {
      const focusVerses = [
        ...(previous.target.focusVerses ?? [previous.target.verse]),
        ...(reference.target.focusVerses ?? [reference.target.verse]),
      ]

      merged[merged.length - 1] = {
        text: text.slice(previous.start, reference.end),
        start: previous.start,
        end: reference.end,
        target: {
          ...previous.target,
          osis: `${previous.target.osis},${reference.target.osis}`,
          focusVerses: [...new Set(focusVerses)],
        },
      }
      continue
    }

    merged.push(reference)
  }

  return merged
}

export const parseInlineBibleReferences = (
  text: string,
  parserLanguage?: BcvLanguage
): InlineBibleReference[] => {
  const references = getBcvParser(parserLanguage).parse(text).osis_and_indices() as OsisAndIndices[]

  const parsedReferences = references
    .map(({ osis, indices }) => {
      const [start, end] = indices
      const target = osisToBibleReferenceTarget(osis, parserLanguage)

      if (!target || start === undefined || end === undefined || end <= start) {
        return undefined
      }

      return {
        text: text.slice(start, end),
        start,
        end,
        target,
      }
    })
    .filter((reference): reference is InlineBibleReference => Boolean(reference))

  return mergeSameChapterSequence(text, parsedReferences)
}

/**
 * References written in the app's language or the usual other one, the current one winning
 * where both match.
 * The study assistant answers in the language of the question, not always in the app's.
 */
export const parseInlineBibleReferencesInAnyLanguage = (text: string): InlineBibleReference[] => {
  const current: BcvLanguage = getLanguage()
  const references: InlineBibleReference[] = []
  for (const language of getReferenceLanguagesToTry(current))
    for (const reference of parseInlineBibleReferences(text, language))
      if (references.every(other => reference.end <= other.start || reference.start >= other.end))
        references.push(reference)
  return references.sort((a, b) => a.start - b.start)
}

const coversWholeInput = (text: string, references: InlineBibleReference[]): boolean => {
  if (!text || !references.length || references[0].start !== 0) return false
  let previousEnd = 0
  for (const reference of references) {
    if (!/^[,;\s]*$/u.test(text.slice(previousEnd, reference.start))) return false
    previousEnd = reference.end
  }
  return previousEnd === text.length
}

export const isExactBibleReferenceInput = (text: string, parserLanguage?: BcvLanguage): boolean => {
  const trimmed = text.trim()
  return coversWholeInput(trimmed, parseInlineBibleReferences(trimmed, parserLanguage))
}

export interface BibleReferenceSegment {
  book: number
  chapter: number
  startVerse: number
  endVerse: number
  isWholeChapter: boolean
}

const segmentsFromOsis = (osis: string, parserLanguage: BcvLanguage): BibleReferenceSegment[] =>
  osis.split(',').flatMap(segment => {
    const [startRef, endRef] = segment.split('-')
    const start = parseOsisRef(startRef)
    const end = endRef ? parseOsisRef(endRef) : start
    // Cross-book ranges have no supported reading surface yet.
    if (!start || !end || start.book !== end.book) return []
    const segments: BibleReferenceSegment[] = []
    for (let chapter = start.chapter; chapter <= end.chapter; chapter += 1) {
      const startVerse = chapter === start.chapter ? (start.verse ?? 1) : 1
      const endVerse =
        chapter === end.chapter && end.verse
          ? end.verse
          : getBcvParser(parserLanguage).lastVerse(start.book, chapter)
      if (!endVerse || startVerse > endVerse) continue
      segments.push({
        book: start.bookNumber,
        chapter,
        startVerse,
        endVerse,
        isWholeChapter:
          (chapter !== start.chapter || !start.verse) && (chapter !== end.chapter || !end.verse),
      })
    }
    return segments
  })

/** Parse once; all consumers use the same recognized text and chapter segments. */
export function parseBibleReferenceInput(
  text: string,
  parserLanguage: BcvLanguage = getLanguage()
) {
  const trimmed = text.trim()
  const references = parseInlineBibleReferences(trimmed, parserLanguage)
  return {
    references,
    isExact: coversWholeInput(trimmed, references),
    segments: references.flatMap(reference =>
      segmentsFromOsis(reference.target.osis, parserLanguage)
    ),
  }
}

export const parseBibleReferenceSegments = (text: string, parserLanguage?: BcvLanguage) =>
  parseBibleReferenceInput(text, parserLanguage).segments
