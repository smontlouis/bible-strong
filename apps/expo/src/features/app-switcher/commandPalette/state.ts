import type { TabItem } from '~state/tabs'
import type { PrimitiveAtom } from 'jotai/vanilla'
import { atom } from 'jotai/vanilla'
import atomWithAsyncStorage from '~helpers/atomWithAsyncStorage'

// Navigation history is independent of the renderer's cache, which can be evicted.
export const recentCommandTabIdsAtom = atom<string[]>([])

// All Web launchers and keyboard shortcuts share this global dialog.
export const commandPaletteOpenAtom = atom(false)
export const commandPaletteReturnFocusAtom = atom<HTMLElement | null>(null)

// The shortcuts guide opened with ?, outside the palette.
export const shortcutGuideOpenAtom = atom(false)

// One-shot scope supplied by category launchers; the new-tab page stays intact.
export const commandPaletteScopeAtom = atom<string | undefined>(undefined)

export const TAB_ACTIONS_SCOPE = 'tab-actions'

// Native category selection replaces the blank tab that launched it.
export const commandPaletteTargetAtom = atom<PrimitiveAtom<TabItem> | undefined>(undefined)

/** What is chosen in the palette opens beside the Tabs on screen, instead of in a Tab of its own. */
export const opensBesideAtom = atomWithAsyncStorage<boolean>('commandPaletteOpensBeside', false)
