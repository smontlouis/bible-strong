import { Fragment, type ReactNode } from 'react'

import Box, { AnimatedBox } from '~common/ui/Box'
import type { ActiveLanguage } from '~helpers/languageUtils'

import { PAGE_BAR_BUTTON, usePageBarRoom } from './usePageBarRoom'

export type PageBarIcon =
  | 'back'
  | 'close'
  | 'search'
  | 'letters'
  | 'language'
  | 'music'
  | 'share'
  | 'page'
  | 'path'
  | 'list'

export type PageBarButton<Icon extends PageBarIcon = PageBarIcon> = {
  icon: Icon
  /** A language: its round flag stands in for the icon. */
  flag?: ActiveLanguage
  label: string
} & (
  | { onPress: () => void; choices?: undefined }
  /** The button opens a menu, which ticks the choice that holds. */
  | { choices: PageBarChoice<Icon>[]; onPress?: undefined }
)

export type PageBarChoice<Icon extends PageBarIcon = PageBarIcon> = {
  icon: Icon
  label: string
  selected: boolean
  onSelect: () => void
}

/** The colours the bar stands on. */
export type PageBarTone = { paper: string; ink: string; dark?: boolean }

export type PageBarProps<Icon extends PageBarIcon = PageBarIcon> = {
  /** Whether the bar shows: a page read full screen calls it with a tap. */
  shown?: boolean
  left: PageBarButton<Icon>
  right?: PageBarButton<Icon> | PageBarButton<Icon>[]
  /** The page's own piece between the buttons. */
  center?: ReactNode
  tone: PageBarTone
  /** The page belongs to a section with its own stack, which opens too (iOS). */
  nested?: boolean
  /** A button where the system draws none: on Android and the web. */
  renderButton: (button: PageBarButton<Icon>) => ReactNode
  /** The page, which runs under the bar. */
  children: ReactNode
}

export const buttonsOf = <Icon extends PageBarIcon>(buttons: PageBarProps<Icon>['right']) =>
  buttons ? [buttons].flat() : []

/** Between two buttons of one side. */
const GAP = 8
/** Far enough above the screen for the row and its shadow. */
const AWAY = 300

/** The row at the top of a page: its buttons, and the page's own piece between them. */
const PageBarRow = <Icon extends PageBarIcon>({
  shown = true,
  left,
  right,
  center,
  renderButton,
  buttonSize = PAGE_BAR_BUTTON,
  fades = true,
}: Omit<PageBarProps<Icon>, 'children' | 'tone' | 'nested'> & {
  buttonSize?: number
  /** Otherwise the row waits above the screen: glass drawn under a faded view can stay blank. */
  fades?: boolean
}) => {
  const header = usePageBarRoom()
  // A side with no button keeps its room, so the middle stays in the middle.
  const side = (buttons: PageBarProps<Icon>['right']) => {
    const all = buttonsOf(buttons)
    const count = Math.max(1, all.length)
    return (
      <Box
        pointerEvents="box-none"
        className="flex-row"
        style={{ width: count * buttonSize + (count - 1) * GAP, gap: GAP }}
      >
        {all.map(button => (
          <Fragment key={button.choices ? 'choices' : button.icon}>{renderButton(button)}</Fragment>
        ))}
      </Box>
    )
  }
  return (
    <AnimatedBox
      pointerEvents={shown ? 'box-none' : 'none'}
      accessibilityElementsHidden={!shown}
      className="justify-between"
      style={[
        header.style,
        { gap: 12 },
        fades
          ? { opacity: shown ? 1 : 0, transitionProperty: 'opacity', transitionDuration: 200 }
          : { transform: [{ translateY: shown ? 0 : -AWAY }] },
      ]}
    >
      {side(left)}
      {center}
      {side(right)}
    </AnimatedBox>
  )
}

export default PageBarRow
