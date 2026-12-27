import type { ReactNode } from 'react'

/** The Web has no sheet above the page's root: its last child is in front. */
export function AboveEverything({ children }: { children: ReactNode }) {
  return children
}
