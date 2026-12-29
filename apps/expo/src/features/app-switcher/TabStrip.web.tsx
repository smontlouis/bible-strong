import { useAtomValue, useSetAtom } from 'jotai/react'
import { HStack, TouchableBox } from '~common/ui/Box'
import Text from '~common/ui/Text'
import { TAB_COLUMN_GAP, TAB_STRIP_HEIGHT, type TabColumn } from '~state/tabTables'
import { leadTabIdAtom, selectTabAtom, tabsAtom } from '~state/tabs'
import TabIcon from './utils/getIconByTabType'

const STRIP_GAP = 4

/** The names of the Tabs that take turns in one place, for want of room, above the one shown. */
export default function TabStrip({ column, tabIds }: { column: TabColumn; tabIds: string[] }) {
  const tabs = useAtomValue(tabsAtom)
  const leadTabId = useAtomValue(leadTabIdAtom)
  const select = useSetAtom(selectTabAtom)
  return (
    <HStack
      accessibilityRole="tablist"
      className="items-center"
      style={{
        position: 'absolute',
        top: 0,
        left: `calc(${column.start * 100}% + ${column.start > 0 ? TAB_COLUMN_GAP / 2 : 0}px)` as `${number}%`,
        right:
          `calc(${(1 - column.end) * 100}% + ${column.end < 1 ? TAB_COLUMN_GAP / 2 : 0}px)` as `${number}%`,
        height: TAB_STRIP_HEIGHT,
        paddingBottom: STRIP_GAP,
        gap: STRIP_GAP,
        pointerEvents: 'auto',
        zIndex: 5,
      }}
    >
      {tabIds.map(tabId => {
        const tab = tabs.find(candidate => candidate.id === tabId)
        if (!tab) return null
        const isShown = tabId === column.tabId
        return (
          <TouchableBox
            key={tabId}
            className={`flex-1 min-w-0 flex-row items-center px-[8px] gap-[6px] rounded-[10px] border ${
              isShown ? 'bg-reverse border-border' : 'border-transparent'
            }`}
            style={{ height: TAB_STRIP_HEIGHT - STRIP_GAP, maxWidth: 220 }}
            accessibilityRole="tab"
            accessibilityLabel={tab.title}
            aria-selected={isShown}
            onPress={() => select(tabId)}
          >
            <TabIcon type={tab.type} size={13} />
            <Text
              className={`flex-1 min-w-0 text-[13px] ${isShown ? 'font-bold' : ''} ${
                tabId === leadTabId ? 'text-primary' : ''
              }`}
              numberOfLines={1}
            >
              {tab.title}
            </Text>
          </TouchableBox>
        )
      })}
    </HStack>
  )
}
