import { findStudyEditor } from '../StudiesDOM/studyEditors'
import type { DeltaStatic } from '../StudiesDOM/quill-types'
import { useStudyOnScreen } from './useStudyOnScreen.web'

/** Writes at the cursor of the Study on screen, when there is one. */
export const useInsertInStudy = (): ((ops: DeltaStatic['ops']) => void) | undefined => {
  const getStudyOnScreen = useStudyOnScreen()
  if (!getStudyOnScreen) return undefined
  return ops => {
    const studyId = getStudyOnScreen()
    if (studyId) findStudyEditor(studyId)?.editor.insert(ops, 'cursor')
  }
}
