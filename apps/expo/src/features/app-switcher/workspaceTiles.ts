import { createContext, useContext } from 'react'

const WorkspaceTilesContext = createContext(false)

export const WorkspaceTilesProvider = WorkspaceTilesContext.Provider

/**
 * The web workspace shows several surfaces, each a tile of its own on the canvas: the Tabs side by
 * side and the side panel (ADR-0137). Otherwise one frame holds the page.
 */
export const useWorkspaceTiles = () => useContext(WorkspaceTilesContext)
