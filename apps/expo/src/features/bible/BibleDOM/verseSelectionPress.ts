import type { VersePress, VerseTarget } from './AnnotationMode/verseTargets'
import type { VerseSelection } from './optimisticVerseSelection'

/**
 * The verses selected once one is pressed with a mouse, or undefined where the press only selects
 * or unselects that verse. A plain press leaves it alone in the selection, and with Shift every
 * verse goes with it from the one pressed before (`anchor`). The verse pressed comes last: the menu
 * stands beside it.
 */
export const getPressedVerses = (
  press: VersePress | undefined,
  { verseKey, version }: VerseTarget,
  { selectedVerses, selectedVersesVersion }: VerseSelection,
  chapterVerseKeys: string[],
  anchor: string | undefined
): string[] | undefined => {
  const selectedKeys = version === selectedVersesVersion ? Object.keys(selectedVerses) : []
  if (press === 'alone') {
    const isOnlyOne = selectedKeys.length === 1 && selectedKeys[0] === verseKey
    return isOnlyOne ? undefined : [verseKey]
  }
  if (press !== 'range' || !selectedKeys.length) return undefined
  // Selected with the keyboard, or the verse pressed before unselected since: from the first one
  const isSelected = anchor !== undefined && selectedKeys.includes(anchor)
  const from = isSelected
    ? chapterVerseKeys.indexOf(anchor)
    : chapterVerseKeys.findIndex(key => selectedKeys.includes(key))
  const to = chapterVerseKeys.indexOf(verseKey)
  if (from < 0 || to < 0) return [verseKey]
  const range = chapterVerseKeys.slice(Math.min(from, to), Math.max(from, to) + 1)
  return [...range.filter(key => key !== verseKey), verseKey]
}
