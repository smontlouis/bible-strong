export type SidebarNewTabMenuProps = {
  canCreateGroup: boolean
  onCreateGroup: () => void
  onNewTab: () => void
  /** Tabs were opened side by side: the reader comes to the front. */
  onOpened?: () => void
}

/** Web only: the button that opens a Tab, or several laid side by side (SidebarNewTabMenu.web). */
export default function SidebarNewTabMenu(_props: SidebarNewTabMenuProps) {
  return null
}
