'use dom'

import { SelectionHandle } from './HighlightComponents'

export interface SelectionHandlesProps {
  hasSelection: boolean
  startPosition: { x: number; y: number } | null
  endPosition: { x: number; y: number } | null
  /** They bound selected words, above which the web's selection bar stands. */
  ofWords?: boolean
}

export function SelectionHandles({
  hasSelection,
  startPosition,
  endPosition,
  ofWords,
}: SelectionHandlesProps): JSX.Element | null {
  if (!hasSelection) return null

  return (
    <>
      {startPosition && (
        <SelectionHandle
          data-words-handle={ofWords ? 'start' : undefined}
          $top={startPosition.y}
          $left={startPosition.x}
          $position="start"
        />
      )}
      {endPosition && (
        <SelectionHandle
          data-words-handle={ofWords ? 'end' : undefined}
          $top={endPosition.y}
          $left={endPosition.x}
          $position="end"
        />
      )}
    </>
  )
}
