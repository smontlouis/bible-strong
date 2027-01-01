import { createContext, useContext } from 'react'
import { useWindowDimensions } from 'react-native'

const TabColumnWidthContext = createContext<number | undefined>(undefined)

export const TabColumnWidthProvider = TabColumnWidthContext.Provider

/** Width a Tab has to itself: its column when several stand side by side, else the window. */
export const useTabColumnWidth = () => {
  const { width } = useWindowDimensions()
  return useContext(TabColumnWidthContext) ?? width
}

/** Width of the column a Tab stands in, or undefined when it has the reader to itself. */
export const useSharedColumnWidth = () => useContext(TabColumnWidthContext)
