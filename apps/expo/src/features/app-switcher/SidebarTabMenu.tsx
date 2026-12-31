import type { ReactNode } from 'react'

export type SidebarTabMenuProps = {
  tabId: string
  /** The Tabs of the row, laid side by side: the menu is about them together. */
  rowTabIds?: string[]
  title: string
  /** The row is pointed at or selected: its actions show. */
  shown: boolean
  /** The Tab was laid beside another one: the reader comes to the front. */
  onOpened?: () => void
  children: ReactNode
}

/** The « … » of a Tab in the web sidebar (SidebarTabMenu.web). */
export default function SidebarTabMenu(_props: SidebarTabMenuProps) {
  return null
}
