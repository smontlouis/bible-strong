import { atom, getDefaultStore } from 'jotai/vanilla'
import { followPointer } from '~features/app-switcher/pointerDrag.web'
import type { DeltaStatic } from '../StudiesDOM/quill-types'
import { getStudyEditors, type StudyEditorHandle } from '../StudiesDOM/studyEditors'

type Frame = { left: number; top: number; width: number; height: number }

export type StudyDrag = {
  /** What is held, as it is named beside the pointer. */
  title: string
  text?: string
  x: number
  y: number
  /** The Studies that can take it, and the line where it would land in the one pointed at. */
  frames: { frame: Frame; isPointed: boolean }[]
  line?: { left: number; top: number; width: number }
  /** Let go of: it goes to its line, or fades where it is. */
  end?: 'dropped' | 'cancelled'
}

export const studyDragAtom = atom<StudyDrag | null>(null)

export const DRAG_END_MS = 170
/** Near the edge of the Study, its page scrolls by itself. */
const EDGE = 56
const EDGE_SPEED = 14

/** The Tab of the Study, or its page in the side panel. */
const getHost = ({ element }: StudyEditorHandle) =>
  element.closest<HTMLElement>('[data-tab-surface]') ?? getScroller(element) ?? element

export const getScroller = (element: Element) => {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(parent).overflowY)) return parent
  }
  return null
}

const toFrame = ({ left, top, width, height }: DOMRect): Frame => ({ left, top, width, height })

/** Holds something above the Studies on screen until it is dropped on a line of one of them. */
export const startStudyDrag = (
  event: Pick<PointerEvent, 'clientX' | 'clientY'>,
  { title, text, load }: { title: string; text?: string; load: () => Promise<DeltaStatic['ops']> }
) => {
  const store = getDefaultStore()
  let point = { x: event.clientX, y: event.clientY }
  let loaded: Promise<DeltaStatic['ops']> | undefined
  let animation = 0
  let target: { editor: StudyEditorHandle; before: number } | undefined

  const show = () => {
    const under = document.elementFromPoint(point.x, point.y)
    target = undefined
    let line: StudyDrag['line']
    const frames = getStudyEditors()
      .filter(({ element }) => !element.closest('[inert]') && element.offsetWidth)
      .map(editor => {
        const host = getHost(editor)
        const isPointed = !!under && host.contains(under)
        if (isPointed) {
          const place = editor.findPlaceAt(point.y)
          const page = (getScroller(editor.element) ?? host).getBoundingClientRect()
          const top = Math.max(page.top + 2, Math.min(place.line.top, page.bottom - 4))
          target = { editor, before: place.before }
          line = { ...place.line, top }
        }
        return { frame: toFrame(host.getBoundingClientRect()), isPointed }
      })
    store.set(studyDragAtom, { title, text, ...point, frames, line })
  }
  const scrollAtEdge = () => {
    const scroller = target && getScroller(target.editor.element)
    if (scroller) {
      const { top, bottom } = scroller.getBoundingClientRect()
      const into = point.y < top + EDGE ? point.y - top - EDGE : point.y - bottom + EDGE
      if (point.y < top + EDGE || point.y > bottom - EDGE) {
        const before = scroller.scrollTop
        scroller.scrollBy(0, (Math.max(-EDGE, Math.min(EDGE, into)) / EDGE) * EDGE_SPEED)
        if (scroller.scrollTop !== before) show()
      }
    }
    animation = requestAnimationFrame(scrollAtEdge)
  }
  const end = (how: StudyDrag['end']) => {
    const last = store.get(studyDragAtom)
    if (!last) return
    store.set(studyDragAtom, { ...last, frames: [], end: how })
    setTimeout(() => {
      if (store.get(studyDragAtom)?.end) store.set(studyDragAtom, null)
    }, DRAG_END_MS)
  }

  return followPointer(point, {
    onMove: next => {
      point = next
      if (!loaded) {
        loaded = load()
        // Said when it is dropped, if it is
        loaded.catch(() => undefined)
        animation = requestAnimationFrame(scrollAtEdge)
      }
      show()
    },
    onDrop: () => {
      const place = target
      end(place ? 'dropped' : 'cancelled')
      if (place) {
        void loaded
          ?.then(ops => place.editor.insert(ops, { before: place.before }))
          .catch(() => {
            console.warn('[Studies] What was dropped could not be loaded')
          })
      }
    },
    onCancel: () => end('cancelled'),
    onEnd: () => cancelAnimationFrame(animation),
  })
}
