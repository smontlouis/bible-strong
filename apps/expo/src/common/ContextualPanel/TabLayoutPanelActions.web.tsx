import { useTabLayoutActions } from '~features/app-switcher/useTabLayoutActions'
import type { FeatherIcon } from '~common/ui/Icon'
import Box from '~common/ui/Box'
import type { ComponentProps } from 'react'
import PanelAction from './PanelAction'
import type { PanelNavigation } from './types'

const ICONS: Record<string, ComponentProps<typeof FeatherIcon>['name']> = {
  'rectangle.split.2x1': 'columns',
  'sidebar.left': 'sidebar',
  'rectangle.split.1x2': 'credit-card',
  'arrow.up.left.and.arrow.down.right': 'maximize-2',
  'arrow.down.right.and.arrow.up.left': 'minimize-2',
  link: 'link',
  plus: 'plus',
  minus: 'minus',
  'minus.square': 'minus-square',
  'square.stack.3d.up': 'layers',
  xmark: 'x',
}

/** At the end of the « … » of a Tab: what lays it beside others. */
export function TabLayoutPanelActions({ navigation }: { navigation: PanelNavigation }) {
  const { actions, run } = useTabLayoutActions()
  if (!actions.length) return null
  return (
    <>
      <Box className="h-px bg-separator my-[6px] mx-[10px]" />
      {actions.map(action => (
        <PanelAction
          key={action.id}
          label={action.title}
          icon={ICONS[String(action.image)]}
          selected={action.state === 'on'}
          onPress={() => {
            navigation.close()
            run(action.id)
          }}
        />
      ))}
    </>
  )
}
