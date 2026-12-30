import type { ReactNode } from 'react'
import Box from '~common/ui/Box'
import { SelectionMenuContext } from '../SelectedVersesModal/selectionMenuContext'
import type { SelectionBarPanelControls } from './types'

export const MoreSeparator = () => <Box className="mx-[10px] my-[4px] h-px bg-border" />

/** « … »: what the bar leaves out, as rows with their keys. An action closes it before it runs. */
export default function MoreActions({
  controls,
  children,
}: {
  controls: SelectionBarPanelControls
  children: (run: (action: () => unknown) => () => void) => ReactNode
}) {
  const run = (action: () => unknown) => () => {
    controls.close()
    void action()
  }
  return (
    <SelectionMenuContext.Provider value={{ openScreen: controls.enter }}>
      <Box className="w-full" testID="selection-bar-more">
        {children(run)}
      </Box>
    </SelectionMenuContext.Provider>
  )
}
