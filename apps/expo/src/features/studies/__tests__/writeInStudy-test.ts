/** @jest-environment jsdom */

import Quill from '../StudiesDOM/quill'
import type { DeltaStatic, QuillInstance } from '../StudiesDOM/quill-types'
import { insertInStudy } from '../StudiesDOM/insertInStudy'
import {
  applyOutsideChange,
  getOutsideChange,
  getStudyContentKey,
} from '../StudiesDOM/mergeStudyContent'
import { createVerseOperations } from '../hooks/verseOperations'
import { createQuoteOperations, type CommentaryQuoteOrigin } from '../studyQuotes'
import '../StudiesDOM/InlineStrong'
import '../StudiesDOM/InlineVerse'
import '../StudiesDOM/VerseBlock'
import '../StudiesDOM/InlineEntity'
import '../StudiesDOM/InlineSource'
import '../StudiesDOM/ModuleBlockVerse'
import '../StudiesDOM/ModuleInlineVerse'
import '../StudiesDOM/ModuleEntity'

jest.mock('react-dom/server.browser', () => ({ renderToString: () => '' }))
jest.mock('../StudiesDOM/Verse', () => () => null)
jest.mock('../StudiesDOM/entity.css', () => ({}))
jest.mock('~i18n', () => ({ t: (key: string) => key }))

const verse = createVerseOperations(
  { title: 'Jean 6:1', content: 'Après cela', version: 'LSG', verses: ['43-6-1'] },
  'block'
) as DeltaStatic['ops']

const createEditor = (ops: DeltaStatic['ops']) => {
  document.body.innerHTML = '<div></div>'
  const Editor = Quill as unknown as new (element: Element, options: object) => QuillInstance
  const quill = new Editor(document.body.firstElementChild!, {
    modules: { toolbar: false, 'block-verse': true, entity: true, 'inline-verse': true },
  })
  quill.setContents({ ops }, 'silent')
  quill.history.clear()
  return quill
}

/** One line of the Study by item: its text, or the verse it holds. */
const linesOf = (quill: QuillInstance) =>
  quill
    .getContents()
    .ops.map(op => {
      const { insert } = op as { insert: string | object }
      return typeof insert === 'string' ? insert : '[verse]'
    })
    .join('')
    .split('\n')

const putCursor = (quill: QuillInstance, index: number) => {
  quill.getModule('entity').range = { index, length: 0 }
}

beforeAll(() => {
  // Not in jsdom
  Range.prototype.getBoundingClientRect ??= () => new DOMRect()
  window.matchMedia ??= (() => ({ matches: false })) as unknown as typeof window.matchMedia
})

describe('verses sent to a study', () => {
  it('come after the line being written, never in the middle of it', () => {
    const quill = createEditor([{ insert: 'Un\nDeux\n' }])
    putCursor(quill, 1)
    insertInStudy(quill, verse, 'cursor')
    expect(linesOf(quill)).toEqual(['Un', '[verse]', '', 'Deux', ''])
    // The cursor waits on the free line, where the next verse goes too
    insertInStudy(quill, verse, 'cursor')
    expect(linesOf(quill)).toEqual(['Un', '[verse]', '[verse]', '', 'Deux', ''])
  })

  it('leave a heading its style at the end of the study', () => {
    const quill = createEditor([{ insert: 'Titre' }, { insert: '\n', attributes: { header: 2 } }])
    insertInStudy(quill, verse, 'end')
    expect(linesOf(quill)).toEqual(['Titre', '[verse]', '', ''])
    expect(quill.getContents().ops[1]).toEqual({ insert: '\n', attributes: { header: 2 } })
  })

  it('land in the gap where they are dropped', () => {
    const quill = createEditor([{ insert: 'Un\nDeux\n' }])
    insertInStudy(quill, verse, { before: 3 })
    expect(linesOf(quill)).toEqual(['Un', '[verse]', 'Deux', ''])
  })

  it('are taken back alone by undo, which never empties the study', () => {
    const quill = createEditor([{ insert: 'Un\n' }])
    quill.insertText(2, ' de plus', 'user')
    insertInStudy(quill, verse, { before: 0 })
    quill.history.undo()
    expect(linesOf(quill)).toEqual(['Un de plus', ''])
    quill.history.undo()
    quill.history.undo()
    expect(linesOf(quill)).toEqual(['Un', ''])
  })
})

describe('words quoted in a study', () => {
  const origin: CommentaryQuoteOrigin = {
    type: 'commentary',
    projectionId: 'henry:fr',
    book: 43,
    chapter: 6,
    sectionId: 's1',
  }
  const passage = { title: 'Jean 6:1', verses: ['43-6-1'], version: 'LSG' }
  const quote = createQuoteOperations('Premier  point.\n\nSecond point.', {
    label: 'Matthew Henry',
    origin,
    passage,
  })
  const quoted = ['Premier point.', 'Second point.', '— Matthew Henry, Jean 6:1']

  it('keep their paragraphs, their author and their passage, on lines of their own', () => {
    const quill = createEditor([{ insert: 'Un\nDeux\n' }])
    putCursor(quill, 1)
    insertInStudy(quill, quote, 'cursor')
    expect(linesOf(quill)).toEqual(['Un', ...quoted, '', 'Deux', ''])
    const { ops } = quill.getContents()
    expect(ops).toContainEqual({ insert: 'Matthew Henry', attributes: { 'inline-source': origin } })
    expect(ops).toContainEqual({ insert: 'Jean 6:1', attributes: { 'inline-verse': passage } })
    // Only the quotation is one: neither the line before nor the one to go on writing on
    const lineStyles = quill.getLines().map(line => line.domNode.nodeName)
    expect(lineStyles).toEqual(['P', 'BLOCKQUOTE', 'BLOCKQUOTE', 'BLOCKQUOTE', 'P', 'P'])
    quill.history.undo()
    quill.history.undo()
    expect(linesOf(quill)).toEqual(['Un', 'Deux', ''])
  })

  it('come at the end or in the gap where they are dropped', () => {
    const quill = createEditor([{ insert: 'Un\n' }])
    insertInStudy(quill, quote, 'end')
    expect(linesOf(quill)).toEqual(['Un', ...quoted, '', ''])
    insertInStudy(quill, quote, { before: 0 })
    expect(linesOf(quill)).toEqual([...quoted, 'Un', ...quoted, '', ''])
    expect(quill.getLines()[3].domNode.nodeName).toBe('P')
    // Another one just before it does not become part of it
    insertInStudy(quill, quote, { before: 0 })
    expect(linesOf(quill)).toEqual([...quoted, '', ...quoted, 'Un', ...quoted, '', ''])
  })
})

describe('a study written elsewhere while it is open', () => {
  it('takes what was added and keeps what is being typed', () => {
    const base = { ops: [{ insert: 'Un\nDeux\n' }] }
    const quill = createEditor(base.ops)
    quill.insertText(2, ' tapé ici', 'user')
    const change = getOutsideChange([base], quill.getContents(), {
      ops: [...base.ops, ...verse],
    })
    applyOutsideChange(quill, change!, 'api')
    expect(linesOf(quill)).toEqual(['Un tapé ici', 'Deux', '[verse]', ''])
  })

  it('does not write twice what was saved with it', () => {
    const base = { ops: [{ insert: 'Un\n' }] }
    const quill = createEditor(base.ops)
    quill.insertText(2, ' tapé', 'user')
    const sent = quill.getContents()
    // Saved and completed at once: the editor never saw the Study with its own text alone
    const outside = { ops: [...sent.ops, ...verse] }
    applyOutsideChange(quill, getOutsideChange([base, sent], quill.getContents(), outside)!, 'api')
    expect(linesOf(quill)).toEqual(['Un tapé', '[verse]', ''])
  })

  it('changes nothing when nothing was added', () => {
    const base = { ops: [{ insert: 'Un' }] }
    const quill = createEditor(base.ops)
    quill.insertText(2, ' tapé', 'user')
    expect(getOutsideChange([base], quill.getContents(), { ops: [{ insert: 'Un\n' }] })).toBeNull()
  })

  it('knows its own content, whatever the order of its keys', () => {
    expect(
      getStudyContentKey({ ops: [{ insert: 'a', attributes: { bold: true, link: 'x' } }] })
    ).toBe(getStudyContentKey({ ops: [{ attributes: { link: 'x', bold: true }, insert: 'a' }] }))
  })
})
