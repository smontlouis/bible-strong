import { useEffect, useEffectEvent, type RefObject } from 'react'
import { createVerseOperations, type StudyVerseData } from '../hooks/verseOperations'
import { useSelectionDrag } from './useSelectionDrag.web'

/** Around the dot of a handle, a press moves the end of the selection. */
const HANDLE_REACH = 14

/** The words selected in a Bible, or those of the annotation open, are dragged to a Study on screen. */
export const useWordsDrag = ({
  tabId,
  words,
  annotationId,
  isEnabled,
  barRef,
}: {
  tabId: string | null | undefined
  words: StudyVerseData | undefined
  annotationId: string | undefined
  isEnabled: boolean
  barRef: RefObject<HTMLElement | null>
}) => {
  const page = tabId ? `[data-tab-surface="${CSS.escape(tabId)}"] ` : ''
  const canDrag = isEnabled && !!words

  // The marks are drawn under the text, out of reach of the pointer
  const isOnWords = ({ clientX: x, clientY: y, target }: PointerEvent) => {
    const surface = tabId && document.querySelector(page)
    if (!(target instanceof Element) || (surface && !surface.contains(target))) return false
    const isOnHandle = [...document.querySelectorAll(`${page}[data-words-handle]`)].some(handle => {
      const { left, top, width, height } = handle.getBoundingClientRect()
      return Math.hypot(x - left - width / 2, y - top - height / 2) < HANDLE_REACH
    })
    if (isOnHandle) return false
    const marks = annotationId
      ? `[data-annotation-id="${CSS.escape(annotationId)}"]`
      : '[data-words-selection]'
    return [...document.querySelectorAll(page + marks)].some(mark => {
      const { left, top, right, bottom } = mark.getBoundingClientRect()
      return x >= left && x <= right && y >= top && y <= bottom
    })
  }

  useSelectionDrag({
    isEnabled: canDrag,
    barRef,
    isOnText: event => {
      if (!isOnWords(event)) return false
      // The text would start another selection there; a click still reaches it
      event.preventDefault()
      return true
    },
    getDrag: () => ({
      title: words?.title ?? '',
      text: words?.content,
      load: async () => (words ? createVerseOperations(words, 'block') : []),
    }),
  })

  const showGrab = useEffectEvent((event: PointerEvent) => {
    const { dataset } = document.documentElement
    if (isOnWords(event)) dataset.onWords = 'true'
    else delete dataset.onWords
  })
  useEffect(() => {
    if (!canDrag) return
    const onMove = (event: PointerEvent) => showGrab(event)
    const style = document.createElement('style')
    style.textContent = `html[data-on-words] ${page}* { cursor: grab }`
    document.head.append(style)
    window.addEventListener('pointermove', onMove)
    return () => {
      window.removeEventListener('pointermove', onMove)
      style.remove()
      delete document.documentElement.dataset.onWords
    }
  }, [canDrag, page])
}
