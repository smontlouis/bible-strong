import type { ReactNode } from 'react'
import type { BibleTab } from '~state/tabs'
import type { TextStyle } from 'react-native'
import type { UniverseItem } from '~themes/universeColors'

export type WindowHeaderRowProps = {
  /** What stands after the icon: the title, or the selectors of a Bible. */
  children?: ReactNode
  /** The buttons and the « … » of the page. */
  actions?: ReactNode
  /** Its buttons have no « … »: in a Tab, one that lays it on screen comes after them. */
  hasTabMenu?: boolean
  /** Its icon, where the Tab or the route does not tell. */
  universe?: UniverseItem
  /** The page can be left: a cross, on a page that is neither a Tab nor in the side panel. */
  canClose?: boolean
  /** In a Tab, goes back from the icon, where no list stands before the title. On a page, leaves it. */
  onBack?: () => void
  /** The text a Bible shows, kept as it stands from the side panel. */
  text?: BibleTab
}

export type WindowHeaderProps = Omit<WindowHeaderRowProps, 'children'> & {
  title?: ReactNode
  titleStyle?: TextStyle
  subTitle?: string
  onTitlePress?: () => void
  background?: boolean
  /** Under the row. */
  children?: ReactNode
}

/** Web only: whether the header here is a window's, with its icon at the left and its cross at the right. */
export const useWindowHeader = () => false

export const WindowHeaderRow = (_props: WindowHeaderRowProps) => null

export default function WindowHeader(_props: WindowHeaderProps) {
  return null
}
