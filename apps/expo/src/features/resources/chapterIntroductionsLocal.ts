import { parseChapterIntro, type ChapterIntro } from '@bible-strong/ai-contract/chapter-intro'
import type { VerseSheetLanguage } from '@bible-strong/ai-contract/verse-sheet'
import { getChapterIntroductionsDbPath } from '~helpers/databases'
import { openSQLiteDatabase, type SQLiteDatabase } from '~helpers/sqlite'
import { isMalformedDatabaseError } from '~helpers/sqliteErrors'
import { offlineResourceRegistry } from './resourceAvailability'

const identity = { kind: 'chapter-introductions' as const }

/**
 * Strobi's introduction of a chapter (`org` numbering) from the installed copy (ADR-0122), or null
 * when the copy is missing, holds none or cannot be read: the caller then asks the study assistant,
 * so this never throws. Only a file SQLite cannot read is marked corrupt, and the next
 * Bible-holding launch installs it again. A database that cannot be opened now (busy, or read
 * while an update replaces it) and a document this build cannot decode (a later format) leave the
 * copy as it is: marking it would download it again at every read.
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
  let database: SQLiteDatabase
  try {
    database = await openSQLiteDatabase(fileName, { useNewConnection: true }, directory)
  } catch {
    return null
  }
  let stored: string | undefined
  try {
    const row = await database.getFirstAsync<{ document: string }>(
      'SELECT document FROM chapter_introductions WHERE book = ? AND chapter = ? AND language = ?',
      [book, chapter, language]
    )
    stored = row?.document
  } catch (error) {
    if (isMalformedDatabaseError(error)) offlineResourceRegistry.markCorrupt(identity)
    return null
  } finally {
    await database.closeAsync().catch(() => undefined)
  }
  if (stored === undefined) return null
  try {
    return parseChapterIntro(JSON.parse(stored))
  } catch {
    return null
  }
}
