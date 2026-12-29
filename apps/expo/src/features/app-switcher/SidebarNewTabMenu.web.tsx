import { useSetAtom, useStore } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import { HStack } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import { MenuView } from '~common/ui/MenuView'
import Text from '~common/ui/Text'
import { cachedTabIdsAtom, tabsAtom, updateActiveGroupAtom } from '~state/tabs'
import { addArrangement, createArrangement, getLastReadText } from './arrangements'
import type { SidebarNewTabMenuProps } from './SidebarNewTabMenu'
import { useArrangements } from './useArrangements'
import { WORKSPACE_SIDEBAR_WIDTH } from './utils/useResponsiveWorkspace'

/** The sidebar's margins, on both sides. */
const MARGINS = 24

const ICONS = {
  wordByWord: 'textformat',
  commentate: 'bubble.left.and.bubble.right',
  sermon: 'pencil',
} as const

/** The button that opens a Tab, or several ready to use side by side. */
export default function SidebarNewTabMenu({
  canCreateGroup,
  onCreateGroup,
  onNewTab,
  onOpened,
}: SidebarNewTabMenuProps) {
  const { t } = useTranslation()
  const arrangements = useArrangements()
  const store = useStore()
  const updateGroup = useSetAtom(updateActiveGroupAtom)
  return (
    <MenuView
      testID="workspace-create-actions"
      accessibilityLabel={t('tabs.new')}
      actions={[
        { id: 'new-tab', title: t('tabs.new'), image: 'plus' },
        {
          id: 'arrangements',
          title: '',
          displayInline: true,
          subactions: arrangements.map(id => ({ id, title: t(`tabs.${id}`), image: ICONS[id] })),
        },
        {
          id: 'groups',
          title: '',
          displayInline: true,
          subactions: [
            {
              id: 'new-group',
              title: t('tabs.newGroup'),
              image: 'folder.badge.plus',
              attributes: { disabled: !canCreateGroup },
            },
          ],
        },
      ]}
      onPressAction={({ nativeEvent }) => {
        const arrangement = arrangements.find(id => id === nativeEvent.event)
        if (arrangement) {
          const read = getLastReadText(store.get(tabsAtom), store.get(cachedTabIdsAtom))
          updateGroup(group => addArrangement(group, createArrangement(arrangement, read)))
          onOpened?.()
        } else if (nativeEvent.event === 'new-group') onCreateGroup()
        else onNewTab()
      }}
    >
      <HStack
        className="items-center justify-center gap-[6px] rounded-full bg-surface hover:bg-light-grey"
        style={{ width: WORKSPACE_SIDEBAR_WIDTH - MARGINS, height: 36 }}
      >
        <FeatherIcon name="plus" size={16} color="grey" />
        <Text className="text-[13px]">{t('tabs.new')}</Text>
      </HStack>
    </MenuView>
  )
}
