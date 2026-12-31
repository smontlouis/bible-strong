import type { CommentaryQuoteOrigin } from '../studyQuotes'
import { dispatch } from './dispatch'
import Quill from './quill'
import type { QuillBlotConstructor } from './quill-types'

const Inline = Quill.import('blots/inline') as QuillBlotConstructor

/** The author under a quotation: opens the text it was taken from. */
class InlineSource extends Inline {
  static blotName = 'inline-source'
  static tagName = 'a'
  static className = 'inline-source'

  static create(origin: CommentaryQuoteOrigin) {
    const node = super.create(origin)
    node.setAttribute('data', JSON.stringify(origin))

    node.addEventListener('click', () => {
      const isReadOnly = node.closest('.ql-container')?.classList.contains('ql-disabled')
      if (isReadOnly) dispatch('VIEW_STUDY_SOURCE', { origin }, node)
    })

    return node
  }

  static formats(domNode: HTMLElement) {
    return JSON.parse(domNode.getAttribute('data') || '{}') as CommentaryQuoteOrigin
  }
}

Quill.register(InlineSource)

export default InlineSource
