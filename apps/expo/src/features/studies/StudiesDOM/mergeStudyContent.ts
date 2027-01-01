import Quill from './quill'
import type { DeltaStatic, QuillInstance } from './quill-types'

type Delta = DeltaStatic & {
  diff(other: Delta): Delta
  transform(other: Delta, priority: boolean): Delta
  length(): number
}
const DeltaClass = Quill.import('delta') as new (delta: { ops: DeltaStatic['ops'] }) => Delta

const sortKeys = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(sortKeys)
  if (!value || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, item]) => [key, sortKeys(item)])
  )
}

/** The same for two copies of one content, though the server gave its keys in another order. */
export const getStudyContentKey = ({ ops }: DeltaStatic) => JSON.stringify(sortKeys(ops))

/** An editor's content ends with a line break; what was written elsewhere may not. */
const asDocument = ({ ops }: DeltaStatic): Delta => {
  const last = (ops.at(-1) ?? {}) as { insert?: unknown }
  const isClosed = typeof last.insert === 'string' && last.insert.endsWith('\n')
  return new DeltaClass({ ops: isClosed ? ops : [...ops, { insert: '\n' }] })
}

const countOf = ({ ops }: DeltaStatic, kind: 'insert' | 'delete') =>
  ops.reduce<number>((sum, op) => {
    const value = (op as Record<string, unknown>)[kind]
    if (value === undefined) return sum
    if (typeof value === 'number') return sum + value
    return sum + (typeof value === 'string' ? value.length : 1)
  }, 0)

/**
 * What to change in the editor for it to take what was added elsewhere to the Study, and keep what
 * is being written in it. `known` are the contents the Study may have had just before: the last one
 * it shared with the editor, and those sent since, saved or not. The nearest is the one it had.
 */
export const getOutsideChange = (
  known: DeltaStatic[],
  editor: DeltaStatic,
  outside: DeltaStatic
): DeltaStatic | null => {
  const goal = asDocument(outside)
  const [nearest] = known
    .map(content => {
      const from = asDocument(content)
      const theirs = from.diff(goal)
      return { from, theirs, size: countOf(theirs, 'insert') + countOf(theirs, 'delete') }
    })
    .sort((a, b) => a.size - b.size)
  if (!nearest) return null
  const change = nearest.from.diff(asDocument(editor)).transform(nearest.theirs, true)
  return change.ops.length ? change : null
}

/** Quill opens a line of its own for what lands after the last one: it goes away again. */
export const applyOutsideChange = (
  quill: QuillInstance,
  change: DeltaStatic,
  source: string
): void => {
  const expected = quill.getLength() + countOf(change, 'insert') - countOf(change, 'delete')
  quill.updateContents(change, source)
  if (quill.getLength() === expected + 1) quill.deleteText(expected - 1, 1, source)
}
