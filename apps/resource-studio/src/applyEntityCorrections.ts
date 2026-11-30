/**
 * Applies config/entity-corrections.json to the entity source database (Entities for English,
 * EntityTranslations for the other languages, EntityRefs for the passages), before the Strong
 * lexicon publications are rebuilt.
 *
 * The source database is not tracked by Git and nothing in this repository regenerates it, so the
 * corrections are kept here. A field whose current value is neither the recorded "from" nor the
 * "to" is reported and left untouched.
 *
 * Usage: tsx src/applyEntityCorrections.ts [--database <path>] [--dry-run]
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const FIELDS = [
  'type',
  'description',
  'summaryHtml',
  'briefest',
  'brief',
  'shortDescription',
  'articleHtml',
] as const
type Field = (typeof FIELDS)[number]

interface Correction {
  uniqueName: string
  language: string
  reason: string
  fields: Partial<Record<Field, { from: string; to: string }>>
}

interface RemovedRef {
  uniqueName: string
  /** `<book>.<chapter>.<verse>`, as EntityRefs.refText writes it. */
  ref: string
  reason: string
}

const args = process.argv.slice(2)
const option = (name: string) => {
  const index = args.indexOf(name)
  return index >= 0 ? args[index + 1] : undefined
}
const databasePath = resolve(option('--database') ?? 'data/entities/bible_entities.production.sqlite')
const dryRun = args.includes('--dry-run')
const { corrections, removedRefs } = JSON.parse(
  readFileSync(resolve('config/entity-corrections.json'), 'utf8')
) as { corrections: Correction[]; removedRefs: RemovedRef[] }

const database = new DatabaseSync(databasePath)
const entityId = database.prepare('SELECT id FROM Entities WHERE uniqueName = ?')

let applied = 0
let already = 0
const conflicts: string[] = []
database.exec('BEGIN')
for (const correction of corrections) {
  const entity = entityId.get(correction.uniqueName) as { id: number } | undefined
  if (!entity) {
    conflicts.push(`${correction.uniqueName}: no such entity`)
    continue
  }
  const english = correction.language === 'en'
  for (const [field, change] of Object.entries(correction.fields) as [
    Field,
    { from: string; to: string },
  ][]) {
    if (!FIELDS.includes(field) || (field === 'type' && !english)) {
      conflicts.push(`${correction.uniqueName} ${correction.language} ${field}: not correctable`)
      continue
    }
    const where = english ? 'id = ?' : 'entityId = ? AND language = ?'
    const keys = english ? [entity.id] : [entity.id, correction.language]
    const table = english ? 'Entities' : 'EntityTranslations'
    const row = database.prepare(`SELECT ${field} AS value FROM ${table} WHERE ${where}`).get(...keys) as
      | { value: string }
      | undefined
    if (row?.value === change.to) {
      already += 1
    } else if (row?.value === change.from) {
      if (!dryRun)
        database.prepare(`UPDATE ${table} SET ${field} = ? WHERE ${where}`).run(change.to, ...keys)
      applied += 1
    } else {
      conflicts.push(
        `${correction.uniqueName} ${correction.language} ${field}: found ${JSON.stringify(row?.value?.slice(0, 80))}`
      )
    }
  }
}

const findRef = database.prepare('SELECT 1 FROM EntityRefs WHERE entityId = ? AND refText = ?')
const deleteRef = database.prepare('DELETE FROM EntityRefs WHERE entityId = ? AND refText = ?')
for (const removed of removedRefs) {
  const entity = entityId.get(removed.uniqueName) as { id: number } | undefined
  if (!entity) {
    conflicts.push(`${removed.uniqueName}: no such entity`)
  } else if (!findRef.get(entity.id, removed.ref)) {
    already += 1
  } else {
    if (!dryRun) deleteRef.run(entity.id, removed.ref)
    applied += 1
  }
}
database.exec(dryRun ? 'ROLLBACK' : 'COMMIT')
database.close()

console.log(
  `${dryRun ? 'Would apply' : 'Applied'} ${applied}, already correct ${already}, conflicts ${conflicts.length} (${databasePath})`
)
for (const conflict of conflicts) console.log(`  conflict ${conflict}`)
if (conflicts.length) process.exitCode = 1
