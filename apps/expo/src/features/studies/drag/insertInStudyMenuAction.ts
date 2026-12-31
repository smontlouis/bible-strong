import type { TFunction } from 'i18next'
import type { MenuAction } from '~common/ui/MenuView'

export const INSERT_IN_STUDY = 'insert-in-study'

/** The line of a « … » menu, while a Study is on screen. */
export const insertInStudyMenuAction = (t: TFunction, insert: unknown): MenuAction[] =>
  insert ? [{ id: INSERT_IN_STUDY, title: t('study.insertInOpen'), image: 'pencil.line' }] : []
