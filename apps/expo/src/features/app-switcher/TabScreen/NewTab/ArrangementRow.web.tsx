import { useAtomValue, useSetAtom, useStore } from 'jotai/react'
import type { PrimitiveAtom } from 'jotai/vanilla'
import { useTranslation } from 'react-i18next'
import Box, { HStack, TouchableBox } from '~common/ui/Box'
import Text from '~common/ui/Text'
import TabIcon from '~features/app-switcher/utils/getIconByTabType'
import { MIN_TAB_COLUMN_ROOM } from '~state/tabTables'
import {
  activeTabTableAtom,
  cachedTabIdsAtom,
  readerWidthAtom,
  tabsAtom,
  updateActiveGroupAtom,
  type BibleTab,
  type TabItem,
} from '~state/tabs'
import {
  ARRANGEMENT_TABS,
  ARRANGEMENTS,
  createArrangement,
  openArrangement,
  type Arrangement,
} from '../../arrangements'

/** Tabs that open side by side, ready to use, in the place of the new Tab. */
export default function ArrangementRow({
  tabAtom,
  compact,
}: {
  tabAtom: PrimitiveAtom<TabItem>
  compact: boolean
}) {
  const { t } = useTranslation()
  const store = useStore()
  const newTab = useAtomValue(tabAtom)
  const updateGroup = useSetAtom(updateActiveGroupAtom)
  // Already beside others, the new Tab takes one place, not several.
  const isBeside = !!useAtomValue(activeTabTableAtom)
  const hasRoom = useAtomValue(readerWidthAtom) >= 2 * MIN_TAB_COLUMN_ROOM
  if (isBeside || !hasRoom) return null

  const open = (arrangement: Arrangement) => {
    const tabs = store.get(tabsAtom)
    const texts = tabs.filter((tab): tab is BibleTab => tab.type === 'bible')
    const read = store
      .get(cachedTabIdsAtom)
      .flatMap(id => texts.find(tab => tab.id === id) ?? [])
      .concat(texts)[0]
    updateGroup(group => openArrangement(group, newTab.id, createArrangement(arrangement, read)))
  }

  return (
    <Box className={compact ? undefined : 'flex-row'} style={{ gap: 14, marginBottom: 38 }}>
      {ARRANGEMENTS.map(arrangement => (
        <TouchableBox
          key={arrangement}
          testID={`new-tab-arrangement-${arrangement}`}
          accessibilityRole="button"
          accessibilityLabel={t(`tabs.${arrangement}`)}
          activeOpacity={0.7}
          className={`overflow-hidden border-continuous flex-row items-center bg-surface rounded-[16px] px-[14px] py-[12px] gap-[12px] ${compact ? '' : 'flex-1'}`}
          onPress={() => open(arrangement)}
        >
          <HStack className="gap-[3px]">
            {ARRANGEMENT_TABS[arrangement].map((type, i) => (
              <Box
                key={i}
                className="items-center justify-center rounded-[5px] bg-light-grey"
                style={{ width: 22, height: 30 }}
              >
                <TabIcon type={type} size={13} />
              </Box>
            ))}
          </HStack>
          <Text className="flex-1 min-w-0 text-[15px] leading-[19px] font-medium">
            {t(`tabs.${arrangement}`)}
          </Text>
        </TouchableBox>
      ))}
    </Box>
  )
}
