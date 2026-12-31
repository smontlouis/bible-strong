import type { DeltaStatic } from './quill-types'

/** Where content lands: at the cursor, at the end, or before the line that starts at an index. */
export type StudyPlace = 'cursor' | 'end' | { before: number }

/** A Study shown on this page, in a Tab or in the side panel. */
export type StudyEditorHandle = {
  studyId: string
  element: HTMLElement
  insert: (ops: DeltaStatic['ops'], place: StudyPlace) => void
  /** The gap between two lines nearest to a height, and where to draw it. */
  findPlaceAt: (y: number) => { before: number; line: { left: number; top: number; width: number } }
  /** When it was last written in: of two Studies on screen, that one takes what is sent. */
  usedAt: number
}

// In the application each Study is a page of its own: only the Web finds them from here.
let editors: readonly StudyEditorHandle[] = []
const listeners = new Set<() => void>()

const setEditors = (next: readonly StudyEditorHandle[]) => {
  editors = next
  for (const listener of listeners) listener()
}

export const registerStudyEditor = (editor: StudyEditorHandle) => {
  setEditors([...editors, editor])
  return () => setEditors(editors.filter(other => other !== editor))
}

export const getStudyEditors = () => editors

export const subscribeToStudyEditors = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** A Tab kept out of sight leaves the keyboard's way (HiddenTabGuard). */
const isOnScreen = ({ element }: StudyEditorHandle) =>
  !element.closest('[inert]') && element.getBoundingClientRect().width > 0

/** The editor of a Study, the one on screen first. */
export const findStudyEditor = (studyId: string) => {
  const same = editors.filter(editor => editor.studyId === studyId)
  const editor = same.find(isOnScreen) ?? same[0]
  return editor && { editor, isOnScreen: isOnScreen(editor) }
}
