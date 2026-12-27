import type { ReactNode } from 'react'

import Box, { AnimatedBox } from '~common/ui/Box'

import type { PageTone } from './kidsReading'
import { type KidsIconName, RoundButton } from './KidsUi'
import { HEADER_BUTTON, useKidsHeader } from './useKidsHeader'

export type KidsBarButton = {
  icon: Extract<KidsIconName, 'back' | 'close' | 'search' | 'letters'>
  label: string
  onPress: () => void
}

export type KidsBarProps = {
  /** Whether the bar shows: a story calls it with a tap. */
  shown?: boolean
  left: KidsBarButton
  right?: KidsBarButton
  /** The section's own piece between the buttons. */
  center?: ReactNode
  /** The page's colours. */
  tone?: PageTone
  /** The page, which runs under the bar. */
  children: ReactNode
}

/** Far enough above the screen for the row and its shadow. */
const AWAY = 300

/** The row at the top of a page: its buttons, and the section's own piece between them. */
const KidsBarRow = ({
  shown = true,
  left,
  right,
  center,
  renderButton = button => <RoundButton size={HEADER_BUTTON} {...button} />,
  buttonSize = HEADER_BUTTON,
  fades = true,
}: Omit<KidsBarProps, 'children' | 'tone'> & {
  renderButton?: (button: KidsBarButton) => ReactNode
  buttonSize?: number
  /** Otherwise the row waits above the screen: glass drawn under a faded view can stay blank. */
  fades?: boolean
}) => {
  const header = useKidsHeader()
  // A side with no button keeps its room, so the middle stays in the middle.
  const side = (button?: KidsBarButton) => (
    <Box pointerEvents="box-none" style={{ width: buttonSize }}>
      {button && renderButton(button)}
    </Box>
  )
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

export default KidsBarRow
