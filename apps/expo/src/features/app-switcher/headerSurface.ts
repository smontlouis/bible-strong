import { createContext, useContext } from 'react'

/** What a page header stands on in the web workspace, laid out as windows (ADR-0137). */
export type HeaderSurface =
  | { kind: 'page' }
  /**
   * `list`: the list of a Tab, which gives its place to what is chosen in it. Covered, it waits
   * under the entry chosen.
   */
  | { kind: 'tab'; tabId: string; list?: 'shown' | 'covered' }
  /** `isPassing`: it goes away unless it is kept as a Tab. */
  | { kind: 'panel'; isPassing: boolean; close: () => void }

/** Null in sheets and dialogs, which have headers of their own. */
const HeaderSurfaceContext = createContext<HeaderSurface | null>(null)

export const HeaderSurfaceProvider = HeaderSurfaceContext.Provider

export const useHeaderSurface = () => useContext(HeaderSurfaceContext)

export const PAGE_SURFACE: HeaderSurface = { kind: 'page' }
