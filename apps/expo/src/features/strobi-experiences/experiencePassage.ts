import { parseBibleReferenceInput } from '~helpers/bcvParser'
import type { LoadVerseTexts } from '~helpers/getVersesContent'
import verseToReference from '~helpers/verseToReference'
import type { ExperiencePassage } from './experienceContext'

/** A long passage keeps its reference; only its first verses go with the question. */
export const MAX_PASSAGE_TEXT_VERSES = 12

/**
 * The passage a reader names (« Romains 8:28 », « Luc 15 »), or `null` when the text names none.
 * Only the first passage counts.
 */
export function passageFromReference(
  text: string,
  language: 'fr' | 'en'
): Pick<ExperiencePassage, 'book' | 'chapter' | 'startVerse' | 'endVerse'> | null {
  const segment = parseBibleReferenceInput(text, language).segments[0]
  if (!segment) return null
  return {
    book: segment.book,
    chapter: segment.chapter,
    startVerse: segment.startVerse,
    endVerse: segment.endVerse,
  }
}

const verseKeys = ({ book, chapter, startVerse, endVerse }: ExperiencePassage) =>
  Array.from(
    { length: Math.max(1, endVerse - startVerse + 1) },
    (_, index) => `${book}-${chapter}-${startVerse + index}`
  )

/**
 * The passage with its text in `version`, and its reference written as the app writes it. A
 * passage whose text cannot be read keeps its reference alone: Strobi can still read it.
 */
export async function withPassageText(
  passage: Pick<ExperiencePassage, 'book' | 'chapter' | 'startVerse' | 'endVerse'>,
  version: string,
  loadVerseTexts: LoadVerseTexts,
  language: 'fr' | 'en'
): Promise<ExperiencePassage> {
  const keys = verseKeys({ ...passage, reference: '' })
  const reference = verseToReference(keys, { language })
  let texts: Record<string, string> = {}
  try {
    texts = await loadVerseTexts(version, keys.slice(0, MAX_PASSAGE_TEXT_VERSES))
  } catch {
    texts = {}
  }
  const text = keys
    .slice(0, MAX_PASSAGE_TEXT_VERSES)
    .map(key => texts[key]?.trim())
    .filter(Boolean)
    .join(' ')
  return {
    ...passage,
    reference,
    ...(text
      ? {
          version,
          text: keys.length > MAX_PASSAGE_TEXT_VERSES ? `${text} […]` : text,
        }
      : {}),
  }
}
