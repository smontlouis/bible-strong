import { useAtomValue, useSetAtom } from 'jotai/react'
import type { PrimitiveAtom } from 'jotai/vanilla'
import { useTranslation } from 'react-i18next'
import Box, { TouchableBox } from '~common/ui/Box'
import Text from '~common/ui/Text'
import { findTabTable, getTableTabIds } from '~state/tabTables'
import { activeGroupAtom, takeNewTabPlaceAtom, type NewTab } from '~state/tabs'
import { useTheme } from '~themes/ThemeProvider'
import { resolveUniverseColors } from '~themes/universeColors'
import TabIcon from '../../utils/getIconByTabType'

const MAX_SHOWN = 8

/** The Tabs of the group that are not on screen: one pressed comes in the place of the new Tab. */
export default function OpenTabs({ newAtom }: { newAtom: PrimitiveAtom<NewTab> }) {
  const { t } = useTranslation()
  const theme = useTheme()
  const newTab = useAtomValue(newAtom)
  const group = useAtomValue(activeGroupAtom)
  const takePlace = useSetAtom(takeNewTabPlaceAtom)
  const table = findTabTable(group, newTab.id)
  const besideIds = table ? getTableTabIds(table) : []
  const others = group.tabs.filter(tab => tab.type !== 'new' && !besideIds.includes(tab.id))
  if (!others.length) return null
  return (
    <Box className="mb-[28px]" testID="new-tab-open-tabs">
      <Text accessibilityRole="header" className="text-[13px] text-grey mb-[8px]">
        {t('tabs.openTabs')}
      </Text>
      <Box className="flex-row flex-wrap gap-[8px]">
        {others.slice(-MAX_SHOWN).map(({ id, type, title }) => (
          <TouchableBox
            key={id}
            className="flex-row items-center gap-[7px] h-[34px] pl-[7px] pr-[12px] rounded-full bg-surface hover:bg-light-grey max-w-full"
            accessibilityRole="button"
            onPress={() => takePlace({ newTabId: newTab.id, tabId: id })}
          >
            <Box
              className="w-[20px] h-[20px] rounded-[4px] items-center justify-center shrink-0"
              style={{ backgroundColor: resolveUniverseColors(theme.colors, type).background }}
            >
              <TabIcon type={type} size={12} />
            </Box>
            <Text className="shrink min-w-0 text-[13px]" numberOfLines={1}>
              {title}
            </Text>
          </TouchableBox>
        ))}
      </Box>
    </Box>
  )
}
