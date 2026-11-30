import { decodeBookIntroductionDocument } from '@bible-strong/resource-domain/contracts/bookIntroductionContract'
import { getBookIntroductionsDbPath } from '~helpers/databases'
import { openSQLiteDatabase } from '~helpers/sqlite'
import { isMalformedDatabaseError } from '~helpers/sqliteErrors'
import type { BookIntroductionsAccess } from './bookIntroductionsAccess'
import { offlineResourceRegistry } from './resourceAvailability'

const identity = { kind: 'book-introductions' as const }

export const isBookIntroductionsInstalled = async () =>
  (await offlineResourceRegistry.getAvailability(identity)).status === 'available'

/**
 * The introduction from the installed copy. Any failure throws, so that the hybrid access asks the
 * API instead; only a file SQLite cannot read is marked corrupt, to be installed again. A document
 * this build cannot decode (a later format) or a busy database leaves the copy as it is: marking it
 * would download it again at every read.
 */
export const localBookIntroductionsAccess: BookIntroductionsAccess = {
  load: async (book, language) => {
    const databasePath = getBookIntroductionsDbPath()
    const fileName = databasePath.split('/').pop()!
    const directory = databasePath.slice(0, -(fileName.length + 1))
    const database = await openSQLiteDatabase(fileName, { useNewConnection: true }, directory)
    try {
      const row = await database.getFirstAsync<{ document: string }>(
        'SELECT document FROM book_introductions WHERE book = ? AND language = ?',
        [book, language]
      )
      return row ? decodeBookIntroductionDocument(JSON.parse(row.document)) : null
    } catch (error) {
      if (isMalformedDatabaseError(error)) offlineResourceRegistry.markCorrupt(identity)
      throw error
    } finally {
      await database.closeAsync()
    }
  },
}
