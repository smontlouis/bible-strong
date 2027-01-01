import { useAtomValue, useSetAtom } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import { HStack, TouchableBox } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { TAB_COLUMN_GAP, TAB_STRIP_HEIGHT, type TabColumn } from '~state/tabTables'
import { addNewTabBesideAtom, leadTabIdAtom, selectTabAtom, tabsAtom } from '~state/tabs'
import { useTheme } from '~themes/ThemeProvider'
import { TabMark } from './WindowHeader.web'

const STRIP_TOP = 6

/** The names of the Tabs that take turns in one place, for want of room, above the one shown. */
export default function TabStrip({ column, tabIds }: { column: TabColumn; tabIds: string[] }) {
  const tabs = useAtomValue(tabsAtom)
  const leadTabId = useAtomValue(leadTabIdAtom)
  const select = useSetAtom(selectTabAtom)
  const add = useSetAtom(addNewTabBesideAtom)
  const { t } = useTranslation()
  const theme = useTheme()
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
        paddingTop: STRIP_TOP,
        paddingHorizontal: 8,
        gap: 2,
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
            className={`shrink min-w-0 flex-row items-center px-[8px] gap-[6px] rounded-t-[8px] border-2 ${
              isShown ? 'bg-reverse' : 'hover:bg-light-grey'
            }`}
            style={{
              height: TAB_STRIP_HEIGHT - STRIP_TOP,
              maxWidth: 190,
              // The text that leads is told by its frame, as its tile is.
              borderColor: tabId === leadTabId ? theme.colors.primary : 'transparent',
            }}
            dataSet={{ tabDrag: tabId }}
            accessibilityRole="tab"
            accessibilityLabel={tab.title}
            aria-selected={isShown}
            onPress={() => select(tabId)}
          >
            <TabMark type={tab.type} />
            <Text
              className={`shrink min-w-0 text-[13px] ${isShown ? 'font-bold' : 'text-grey'}`}
              numberOfLines={1}
            >
              {tab.title}
            </Text>
          </TouchableBox>
        )
      })}
      {column.end === 1 && (
        <TouchableBox
          className="shrink-0 items-center justify-center w-[28px] h-[28px] rounded-[8px] hover:bg-light-grey"
          accessibilityRole="button"
          accessibilityLabel={t('tabs.newBeside')}
          onPress={() => add()}
        >
          <FeatherIcon name="plus" size={16} color="grey" />
        </TouchableBox>
      )}
    </HStack>
  )
}
