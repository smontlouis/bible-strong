import Quill from './quill'
import type { DeltaStatic, QuillBlot, QuillInstance } from './quill-types'
import { scrollSelectionIntoView } from './scrollSelectionIntoView'
import type { StudyPlace } from './studyEditors'

type Line = { start: number; end: number; isEmpty: boolean }

const isBlock = (ops: DeltaStatic['ops']) => {
  const [first] = ops
  return typeof first === 'object' && first !== null && 'insert' in first
    ? typeof (first as { insert?: unknown }).insert === 'object'
    : false
}

/** Whole lines, each with its own style: a quotation. */
const isLines = (ops: DeltaStatic['ops']) => {
  const last = (ops.at(-1) as { insert?: unknown } | undefined)?.insert
  return typeof last === 'string' && last.endsWith('\n')
}

const lengthOf = (ops: DeltaStatic['ops']) =>
  ops.reduce<number>((sum, op) => {
    const { insert } = op as { insert?: unknown }
    return sum + (typeof insert === 'string' ? insert.length : 1)
  }, 0)

const lineAt = (quill: QuillInstance, index: number): Line | null => {
  const [line] = quill.getLine(index) as [QuillBlot | null, number]
  if (!line) return null
  const start = quill.getIndex(line)
  const end = start + line.length()
  return { start, end, isEmpty: end - start === 1 }
}

const isQuoteAt = (quill: QuillInstance, index: number) =>
  index >= 0 &&
  index < quill.getLength() &&
  (quill.getLine(index) as [QuillBlot | null, number])[0]?.domNode.nodeName === 'BLOCKQUOTE'

const ENTER = 'cubic-bezier(.23,1,.32,1)'

/** What just arrived settles in, then its glow fades: the eye is often on the Bible beside. */
const pointOut = (quill: QuillInstance, index: number, length = 1) => {
  const lines = quill.getLines(index, length)
  lines.forEach((line, i) => glowOn(quill, line, i > 0, i < lines.length - 1))
}

/** Joined lines spread sideways only where they meet, or the glow would double there. */
const glowOn = (quill: QuillInstance, line: QuillBlot, isAfter: boolean, isBefore: boolean) => {
  const node = line.domNode
  if (!(node instanceof HTMLElement) || typeof node.animate !== 'function') return
  const color = getComputedStyle(quill.container).getPropertyValue('--study-link-color')
  const glow = (share: number) =>
    `color-mix(in srgb, ${color || 'currentColor'} ${share}%, transparent)`
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    node.animate(
      [
        { opacity: 0, transform: 'translateY(-6px) scale(.985)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 220, easing: ENTER }
    )
  }
  const spread = {
    borderRadius: `${isAfter ? '0 0' : '6px 6px'} ${isBefore ? '0 0' : '6px 6px'}`,
    clipPath: `inset(${isAfter ? 0 : -6}px -6px ${isBefore ? 0 : -6}px)`,
  }
  const lit = { ...spread, backgroundColor: glow(18), boxShadow: `0 0 0 6px ${glow(18)}` }
  node.animate(
    [
      lit,
      { ...lit, offset: 0.35 },
      { ...spread, backgroundColor: glow(0), boxShadow: `0 0 0 6px ${glow(0)}` },
    ],
    { duration: 1400, easing: 'ease-out' }
  )
}

/** The cursor waits there without taking the focus from the text being read beside. */
const placeCaret = (quill: QuillInstance, index: number) => {
  const range = { index, length: 0 }
  for (const name of ['entity', 'block-verse', 'inline-verse']) quill.getModule(name).range = range
  quill.selection.savedRange = range
  if (quill.hasFocus()) quill.setSelection(range, Quill.sources.SILENT)
}

/**
 * Writes verses, or what is quoted, in a Study without splitting a line: they come after the one being written, or in
 * the gap chosen. The cursor is left after them, ready to go on. One undo takes them back.
 */
export const insertInStudy = (
  quill: QuillInstance,
  ops: DeltaStatic['ops'],
  place: StudyPlace
): void => {
  const caret = quill.getModule('entity').range
  // Out of focus, the browser still holds a selection here, which Quill would give the focus back to
  if (!quill.hasFocus()) quill.setSelection(null, Quill.sources.SILENT)
  const insertAt = (index: number, content: DeltaStatic['ops']) => {
    quill.history.cutoff()
    quill.updateContents(
      { ops: [...(index ? [{ retain: index }] : []), ...content] },
      Quill.sources.API
    )
    quill.history.cutoff()
  }

  if (place === 'cursor' && caret && !isBlock(ops) && !isLines(ops)) {
    const index = Math.min(caret.index + caret.length, quill.getLength() - 1)
    insertAt(index, ops)
    const added = lengthOf(ops)
    placeCaret(quill, index + added)
    scrollSelectionIntoView(quill, { index, length: added })
    pointOut(quill, index)
    return
  }

  const length = quill.getLength()
  let index = length
  if (typeof place === 'object') index = Math.min(place.before, length)
  else {
    const line = lineAt(
      quill,
      place === 'cursor' && caret ? Math.min(caret.index + caret.length, length - 1) : length - 1
    )
    if (line) index = line.isEmpty ? line.start : line.end
  }

  const lines = isBlock(ops)
    ? [...ops.slice(0, 1), { insert: '\n' }]
    : isLines(ops)
      ? [
          // Two quotations one after the other stay two
          ...(isQuoteAt(quill, index - 1) ? [{ insert: '\n' }] : []),
          ...ops,
          ...(isQuoteAt(quill, index) ? [{ insert: '\n' }] : []),
        ]
      : [...ops.slice(0, -1), { insert: '\n' }]
  insertAt(index, lines)

  const added = lengthOf(lines)
  const next = Math.min(index + added, quill.getLength())
  if (typeof place === 'object') {
    placeCaret(quill, Math.min(next, quill.getLength() - 1))
  } else {
    // A line to go on writing on, after the verses
    const following = next < quill.getLength() ? lineAt(quill, next) : null
    if (!following?.isEmpty) insertAt(next, [{ insert: '\n' }])
    placeCaret(quill, next)
  }
  scrollSelectionIntoView(quill, { index, length: 1 })
  pointOut(quill, index, added - 1)
}

/** The gap between two lines nearest to a height, for what is dropped. */
export const findGapAt = (quill: QuillInstance, y: number) => {
  const root = quill.root.getBoundingClientRect()
  const style = getComputedStyle(quill.root)
  const left = root.left + parseFloat(style.paddingLeft)
  const width = root.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
  let bottom: number | null = null
  for (const line of quill.getLines()) {
    const node = line.domNode
    if (!(node instanceof HTMLElement)) continue
    const rect = node.getBoundingClientRect()
    if (y < rect.top + rect.height / 2) {
      const top = bottom === null ? rect.top - 4 : (bottom + rect.top) / 2
      return { before: quill.getIndex(line), line: { left, top, width } }
    }
    bottom = rect.bottom
  }
  return { before: quill.getLength(), line: { left, top: (bottom ?? root.top) + 4, width } }
}
