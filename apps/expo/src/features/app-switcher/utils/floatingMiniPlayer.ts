import { atom } from 'jotai'

/**
 * Height the small audio player (and news peek) takes at the bottom left of a wide workspace
 * whose sidebar is hidden or floating, gap included; 0 when nothing floats there. The reader's
 * footer rises above it instead of sliding under it.
 */
export const floatingMiniPlayerHeightAtom = atom(0)
