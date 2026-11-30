import { parseChapterIntro, type ChapterIntro } from '@bible-strong/ai-contract/chapter-intro'
import type { VerseSheetLanguage } from '@bible-strong/ai-contract/verse-sheet'
import { getChapterIntroductionsDbPath } from '~helpers/databases'
import { openSQLiteDatabase } from '~helpers/sqlite'
import { offlineResourceRegistry } from './resourceAvailability'

const identity = { kind: 'chapter-introductions' as const }

/**
 * Strobi's introduction of a chapter (`org` numbering) from the installed copy (ADR-0122), or null
 * when the copy is missing or holds none: the caller then asks the study assistant. A copy that
 * cannot be read is marked corrupt, and the next Bible-holding launch installs it again.
 */
export const loadInstalledChapterIntro = async (
  book: number,
  chapter: number,
  language: VerseSheetLanguage
): Promise<ChapterIntro | null> => {
  if ((await offlineResourceRegistry.getAvailability(identity)).status !== 'available') return null
  const databasePath = getChapterIntroductionsDbPath()
  const fileName = databasePath.split('/').pop()!
  const directory = databasePath.slice(0, -(fileName.length + 1))
  try {
    const database = await openSQLiteDatabase(fileName, { useNewConnection: true }, directory)
    try {
      const row = await database.getFirstAsync<{ document: string }>(
        'SELECT document FROM chapter_introductions WHERE book = ? AND chapter = ? AND language = ?',
        [book, chapter, language]
      )
      return row ? parseChapterIntro(JSON.parse(row.document)) : null
    } finally {
      await database.closeAsync()
    }
  } catch {
    offlineResourceRegistry.markCorrupt(identity)
    return null
  }
}
