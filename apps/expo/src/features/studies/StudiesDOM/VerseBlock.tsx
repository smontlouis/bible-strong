import React from 'react'
import { renderToString } from 'react-dom/server.browser'
import Verse from './Verse'
import { dispatch } from './dispatch'
import Quill from './quill'
import type { QuillEmbedConstructor, QuillInstance, VerseBlockPayload } from './quill-types'

declare const quill: QuillInstance

const Embed = Quill.import('blots/embed') as QuillEmbedConstructor

class VerseBlock extends Embed {
  static blotName = 'block-verse'

  static tagName = 'div'

  static className = 'block-verse'

  static create(data: VerseBlockPayload) {
    const node = super.create(data)
    const { title, content, version, verses, source } = data
    node.innerHTML = renderToString(<Verse {...{ title, content, version, source }} />)
    node.setAttribute('data', JSON.stringify(data))
    node.setAttribute('spellcheck', 'false')
    node.setAttribute('autocomplete', 'off')
    node.setAttribute('autocorrect', 'off')
    node.setAttribute('autocapitalize', 'off')

    node.addEventListener('click', (event: Event) => {
      const isReadOnly = node.closest('.ql-container')?.classList.contains('ql-disabled')
      if (!isReadOnly) return
      const origin = source?.origin
      const isOnPassage =
        event.target instanceof Element && !!event.target.closest('.block-verse--passage')
      if (!origin || isOnPassage) {
        dispatch('VIEW_BIBLE_VERSE', { arrayVerses: verses, version }, node)
      } else if (origin.type === 'commentary') {
        dispatch('VIEW_STUDY_SOURCE', { origin }, node)
      } else {
        dispatch('VIEW_STUDY_ENTITY', { endpoint: origin.endpoint }, node)
      }
    })

    node.querySelector('.block-delete')?.addEventListener('click', () => {
      node.remove()
    })

    return node
  }

  static formats(domNode: HTMLElement) {
    const data = domNode.getAttribute('data')
    return JSON.parse(data!) as VerseBlockPayload
  }

  static value(domNode: HTMLElement) {
    const data = domNode.getAttribute('data')
    return JSON.parse(data!) as VerseBlockPayload
  }

  /**
   * Redefine the `update` method to handle the `childList` case.
   * This is necessary to correctly handle "backspace" on Android using Gboard.
   * It behaves differently than other cases and we need to handle the node
   * removal instead of the `characterData`.
   */
  update(mutations: MutationRecord[], context: unknown) {
    // `childList` mutations are not handled on Quill
    // see `update` implementation on:
    // https://github.com/quilljs/quill/blob/master/blots/embed.js

    mutations.forEach(mutation => {
      if (mutation.type != 'childList') return
      if (mutation.removedNodes.length == 0) return

      setTimeout(() => this._remove(), 0)
    })

    const unhandledMutations = mutations.filter(m => m.type != 'childList')
    super.update(unhandledMutations, context)
  }

  _remove() {
    // NOTE: call this function as:
    // setTimeout(() => this._remove(), 0);
    // otherwise you'll get the error: "The given range isn't in document."
    const cursorPosition = (quill.getSelection()?.index || 0) - 1

    // see `remove` implementation on:
    // https://github.com/quilljs/parchment/blob/master/src/blot/abstract/shadow.ts
    this.remove()

    // schedule cursor positioning after quill is done with whatever has scheduled
    setTimeout(() => quill.setSelection(cursorPosition, Quill.sources.API), 0)
  }
}

Quill.register(VerseBlock)
