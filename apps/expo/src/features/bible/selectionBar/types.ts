import type { ColorItem } from '~common/ColorCircleGrid'
import type { PanelScreen } from '~common/ContextualPanel/types'
import type { ActionItemProps } from '../SelectedVersesModal/types'
import type { AnnotationType } from '../hooks/useAnnotationMode'
import type { SelectionStrongWordPreview, SelectionStrongWords } from '../useSelectionStrongWords'

/** The text the bar stands above, found again in the reader at each frame. */
export type SelectionBarTarget = {
  /** The verses of the selection, in reading order: the bar stands above the first one. */
  verseKeys: string[]
  /** Parallel reading shows a verse once for each version. */
  version: string
  /** Words are selected, or the words of an annotation: the bar stands above the first one. */
  words?: 'selection' | { annotationId: string }
}

export type SelectionBarAction = Pick<
  ActionItemProps,
  'name' | 'svgSource' | 'tintColor' | 'label' | 'onPress' | 'disabled' | 'isActive' | 'shortcut'
> & {
  id: string
  /** What it opens already stands beside the reader. */
  isBeside?: boolean
}

export type SelectionBarColors = {
  /** What a color does, for the button that stands for all of them in a narrow reader. */
  label: string
  items: ColorItem[]
  selected?: string
  onSelect: (colorKey: string) => void
  onEdit?: (colorKey: string) => void
  onAdd: () => void
}

/** The ways to mark words. */
export type SelectionBarMarks = {
  items: readonly { type: AnnotationType; label: string }[]
  active: AnnotationType
  color: string
  onSelect: (type: AnnotationType) => void
}

export type SelectionBarStudy = {
  actions: SelectionBarAction[]
  words?: {
    result: SelectionStrongWords
    message?: string
    onOpen: (word: SelectionStrongWordPreview) => void
  }
}

/** What the bar holds for one kind of selection. */
export type SelectionBarContent = {
  /** Another selection: the bar moves to it and shows its first actions again. */
  id: string
  target: SelectionBarTarget
  accessibilityLabel: string
  /** Nothing is chosen yet: the bar only says what to choose, and ends the mode. */
  empty?: { message: string; onClose: () => void }
  marks?: SelectionBarMarks
  colors: SelectionBarColors
  actions: SelectionBarAction[]
  study: SelectionBarStudy
}

/** The panel the bar opens: « … », and the forms of its actions. */
export type SelectionBarPanel = {
  screens: Record<string, PanelScreen>
  onClose: () => void
}

export const MORE_SCREEN = 'actions'

/** Opens and closes the bar's panel, for its buttons as for the keys. */
export type SelectionBarPanelControls = {
  /** The screen shown, or null while the panel is closed. */
  current: () => string | null
  open: (screen: string) => void
  /** Goes from « … » to one of its forms. */
  enter: (screen: string) => void
  close: () => void
}
