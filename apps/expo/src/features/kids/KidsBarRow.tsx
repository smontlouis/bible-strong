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

/** The room of one of iOS's own buttons beside the middle piece. */
const NATIVE_BUTTON = 48

/** The row at the top of a page. `native`: iOS draws the buttons, and the row keeps their room. */
const KidsBarRow = ({
  shown = true,
  left,
  right,
  center,
  native = false,
}: Omit<KidsBarProps, 'children' | 'tone'> & { native?: boolean }) => {
  const header = useKidsHeader()
  const side = (button?: KidsBarButton) =>
    button && !native ? (
      <RoundButton size={HEADER_BUTTON} {...button} />
    ) : (
      <Box pointerEvents="none" style={{ width: native ? NATIVE_BUTTON : HEADER_BUTTON }} />
    )
  return (
    <AnimatedBox
      pointerEvents={shown ? 'box-none' : 'none'}
      className="justify-between"
      style={[
        header.style,
        { gap: 12, opacity: shown ? 1 : 0, transitionProperty: 'opacity', transitionDuration: 200 },
      ]}
    >
      {side(left)}
      {center}
      {side(right)}
    </AnimatedBox>
  )
}

export default KidsBarRow
