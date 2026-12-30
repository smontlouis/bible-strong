import type { PrimitiveAtom } from 'jotai/vanilla'
import type { ReactNode } from 'react'
import type { TabItem } from '~state/tabs'

export type TabPagesProps = {
  tab: TabItem
  tabAtom: PrimitiveAtom<TabItem>
  renderTab: (tab: TabItem, tabAtom: PrimitiveAtom<TabItem>) => ReactNode
  /** What the Tab shows. */
  children: ReactNode
}

/** Web only: keeps the list of a Tab under the entry chosen in it. */
export default function TabPages({ children }: TabPagesProps) {
  return children
}
