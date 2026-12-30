import { useEffect, useState } from 'react'

import type { VerseTarget } from './AnnotationMode/verseTargets'

// A toggle the native side never reflects (it ignored it, or the selection changed meanwhile)
// stops being shown after this delay, and the selection it sent back is shown again.
const UNCONFIRMED_TOGGLE_LIFETIME = 1500

export interface VerseSelection {
  selectedVerses: Record<string, boolean>
  selectedVersesVersion: string
}

/**
 * A verse the reader selected or unselected in the Bible view, shown before the selection the
 * native side holds comes back with it.
 */
export interface OptimisticVerseToggle {
  verseKey: string
  version: string
  selected: boolean
  /** The tap still waits to rule out a double tap: nothing was sent to the native side yet. */
  held: boolean
  updatedAt: number
}

const isVerseSelected = (selection: VerseSelection, { verseKey, version }: VerseTarget) =>
  Boolean(selection.selectedVerses[verseKey]) && selection.selectedVersesVersion === version

/** Without any verse, the version of a selection says nothing. */
export const isSameSelection = (a: VerseSelection, b: VerseSelection) => {
  const verseKeys = Object.keys(a.selectedVerses)
  return (
    verseKeys.length === Object.keys(b.selectedVerses).length &&
    verseKeys.every(key => b.selectedVerses[key]) &&
    (!verseKeys.length || a.selectedVersesVersion === b.selectedVersesVersion)
  )
}

const applyToggle = (
  selection: VerseSelection,
  { verseKey, version, selected }: OptimisticVerseToggle
): VerseSelection => {
  if (!selected) {
    if (!isVerseSelected(selection, { verseKey, version })) return selection
    const { [verseKey]: _unselected, ...selectedVerses } = selection.selectedVerses
    return { ...selection, selectedVerses }
  }
  // As on the native side, a selection stays in one version: a verse of another one starts anew.
  const selectedVerses = version === selection.selectedVersesVersion ? selection.selectedVerses : {}
  return {
    selectedVerses: { ...selectedVerses, [verseKey]: true },
    selectedVersesVersion: version,
  }
}

export const applyVerseToggles = (
  selection: VerseSelection,
  toggles: readonly OptimisticVerseToggle[]
): VerseSelection => toggles.reduce(applyToggle, selection)

/** The toggle a tap on this verse makes, given the selection shown. */
export const createVerseToggle = (
  shown: VerseSelection,
  target: VerseTarget,
  held: boolean,
  now: number
): OptimisticVerseToggle => ({
  verseKey: target.verseKey,
  version: target.version,
  selected: !isVerseSelected(shown, target),
  held,
  updatedAt: now,
})

/** Toggles sent to the native side whose effect its selection now shows. */
export const isVerseToggleConfirmed = (selection: VerseSelection, toggle: OptimisticVerseToggle) =>
  !toggle.held && isVerseSelected(selection, toggle) === toggle.selected

const isSameVerse = (toggle: OptimisticVerseToggle, target: VerseTarget) =>
  toggle.verseKey === target.verseKey && toggle.version === target.version

/**
 * Shows a verse as selected or unselected the moment it is tapped, instead of after the round
 * trip through the native side. `selection` is what the native side holds; `shownSelection`
 * adds the taps it has not reflected yet, and `decidedSelection` leaves out the taps still
 * held back to rule out a double tap.
 */
export function useOptimisticVerseSelection(selection: VerseSelection) {
  const [toggles, setToggles] = useState<OptimisticVerseToggle[]>([])
  // Another selection took the place of the whole one (none, once every verse is unselected): it
  // is shown until the native side follows
  const [replacement, setReplacement] = useState<{ selection: VerseSelection; at: number } | null>(
    null
  )
  const { selectedVerses, selectedVersesVersion } = selection
  const isReplacementReturned =
    replacement !== null &&
    (isSameSelection(selection, replacement.selection) ||
      isSameSelection(
        selection,
        applyVerseToggles(
          replacement.selection,
          toggles.filter(toggle => !toggle.held)
        )
      ))

  useEffect(() => {
    if (replacement === null) return
    if (isReplacementReturned) {
      setReplacement(null)
      return
    }
    const timer = setTimeout(
      () => setReplacement(null),
      Math.max(0, replacement.at + UNCONFIRMED_TOGGLE_LIFETIME - Date.now())
    )
    return () => clearTimeout(timer)
  }, [replacement, isReplacementReturned])

  // The selection the toggles apply to
  const baseSelection = replacement?.selection ?? selection

  // A toggle is no longer needed once the selection coming back from the native side shows it
  useEffect(() => {
    setToggles(previous => {
      const returned = { selectedVerses, selectedVersesVersion }
      const pending = previous.filter(toggle => !isVerseToggleConfirmed(returned, toggle))
      return pending.length === previous.length ? previous : pending
    })
  }, [selectedVerses, selectedVersesVersion])

  useEffect(() => {
    if (!toggles.length) return
    const oldest = Math.min(...toggles.map(toggle => toggle.updatedAt))
    const timer = setTimeout(
      () => {
        const now = Date.now()
        setToggles(previous =>
          previous.filter(toggle => now - toggle.updatedAt < UNCONFIRMED_TOGGLE_LIFETIME)
        )
      },
      Math.max(0, oldest + UNCONFIRMED_TOGGLE_LIFETIME - Date.now())
    )
    return () => clearTimeout(timer)
  }, [toggles])

  const shownSelection = applyVerseToggles(baseSelection, toggles)
  const decidedSelection = applyVerseToggles(
    baseSelection,
    toggles.filter(toggle => !toggle.held)
  )

  // A tap held back to rule out a double tap: shown already, sent once the tap is confirmed
  const showHeldToggle = (target: VerseTarget) => {
    setToggles(previous => {
      if (previous.some(toggle => toggle.held && isSameVerse(toggle, target))) return previous
      const others = previous.filter(toggle => !isSameVerse(toggle, target))
      const decided = applyVerseToggles(
        baseSelection,
        others.filter(toggle => !toggle.held)
      )
      return [...others, createVerseToggle(decided, target, true, Date.now())]
    })
  }

  // A toggle sent to the native side: the held one becomes sent, otherwise a new one is shown
  const showSentToggle = (target: VerseTarget) => {
    setToggles(previous => {
      const now = Date.now()
      const held = previous.find(toggle => toggle.held && isSameVerse(toggle, target))
      if (held) {
        return previous.map(toggle =>
          toggle === held ? { ...toggle, held: false, updatedAt: now } : toggle
        )
      }
      const others = previous.filter(toggle => !isSameVerse(toggle, target))
      const decided = applyVerseToggles(
        baseSelection,
        previous.filter(toggle => !toggle.held)
      )
      return [...others, createVerseToggle(decided, target, false, now)]
    })
  }

  const discardHeldToggles = () => {
    setToggles(previous =>
      previous.some(toggle => toggle.held) ? previous.filter(toggle => !toggle.held) : previous
    )
  }

  // A whole selection sent to the native side, in the place of the one shown
  const showSentSelection = (sent: VerseSelection) => {
    setToggles([])
    setReplacement({ selection: sent, at: Date.now() })
  }

  // Every verse unselected: by a tap away from the text, or by words taking over the selection
  const showClearedSelection = () =>
    showSentSelection({ selectedVerses: {}, selectedVersesVersion })

  return {
    shownSelection,
    decidedSelection,
    showHeldToggle,
    showSentToggle,
    discardHeldToggles,
    showSentSelection,
    showClearedSelection,
  }
}
