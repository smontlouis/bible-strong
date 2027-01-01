import {
  bibleVersification,
  convertVerseKey,
  type VersificationId,
} from '@bible-strong/resource-domain/versification'
import type { ReadingPlace } from './tabFollowing'

/**
 * Whether verses stand in the passage read: among the verses selected, else in the chapter.
 * `version`: whose numbering they are in, when it is not the one of the text read.
 */
export const isInReadPassage = (
  { book, chapter, version: readVersion, selection }: Omit<ReadingPlace, 'verse'>,
  verseKeys: string[],
  version = readVersion
) => {
  const from = bibleVersification(version) as VersificationId | undefined
  const to = bibleVersification(readVersion) as VersificationId | undefined
  const selected = Object.keys(selection ?? {})
  const isRead = (key: string) =>
    selected.length ? selected.includes(key) : key.startsWith(`${book}-${chapter}-`)
  return verseKeys.some(key =>
    from && to && from !== to ? convertVerseKey(key, from, to).some(isRead) : isRead(key)
  )
}
