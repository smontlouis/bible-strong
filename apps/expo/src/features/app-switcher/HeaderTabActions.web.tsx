import { useContext } from 'react'
import { useGlobalSearchParams, usePathname, useRouter } from 'expo-router'
import { useAtomValue, useSetAtom, useStore } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import { useStore as useReduxStore } from 'react-redux'
import type { RootState } from '~redux/modules/reducer'
import { TabCommandContext } from '~common/useTabCommands'
import { TouchableBox } from '~common/ui/Box'
import Text from '~common/ui/Text'
import { getTabChain } from '~state/tabFollowing'
import {
  activeGroupAtom,
  keepTabAtom,
  selectTabAtom,
  sideBySideTabsAtom,
  tabsAtom,
  toggleTabChainAtom,
} from '~state/tabs'
import { useTheme } from '~themes/ThemeProvider'
import { PassingPaneContext } from './passingPane'
import { createRouteTab, findSameTab, nameTab } from './routeTab'

/** Web only: the chain of a Tab beside others, and « Garder » in the side panel. */
export default function HeaderTabActions() {
  const isOn = useAtomValue(sideBySideTabsAtom)
  const tabId = useContext(TabCommandContext)
  const isPassing = useContext(PassingPaneContext)
  if (!isOn) return null
  if (tabId) return <TabChain tabId={tabId} />
  return isPassing ? <KeepButton /> : null
}

const ICONS = {
  on: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  off: 'M18.8 12.3l1.7-1.7a5 5 0 0 0-7.1-7.1l-1.7 1.7M5.2 11.8l-1.7 1.7a5 5 0 0 0 7.1 7.1l1.7-1.8M8 2v3M2 8h3M16 19v3M19 16h3',
}

/** Whether the Tab follows the text that leads. Pressed, its chain is cut or restored. */
function TabChain({ tabId }: { tabId: string }) {
  const { t } = useTranslation()
  const theme = useTheme()
  const chain = getTabChain(useAtomValue(activeGroupAtom), tabId)
  const toggle = useSetAtom(toggleTabChainAtom)
  if (!chain) return null
  return (
    <TouchableBox
      className="items-center justify-center w-[36px] h-[40px]"
      accessibilityRole="switch"
      accessibilityLabel={t('tabs.follow')}
      aria-checked={chain === 'on'}
      onPress={() => toggle(tabId)}
    >
      <svg
        width={17}
        height={17}
        viewBox="0 0 24 24"
        fill="none"
        stroke={chain === 'on' ? theme.colors.primary : theme.colors.grey}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d={ICONS[chain]} />
      </svg>
    </TouchableBox>
  )
}

/** Makes a Tab of what the panel shows, beside the text. Already one, it goes to it. */
function KeepButton() {
  const { t } = useTranslation()
  const router = useRouter()
  const store = useStore()
  const reduxStore = useReduxStore<RootState>()
  const pathname = usePathname()
  const params = useGlobalSearchParams()
  const tabs = useAtomValue(tabsAtom)
  const tab = createRouteTab({ pathname, params })
  if (!tab) return null
  const kept = findSameTab(tabs, tab)
  return (
    <TouchableBox
      className="items-center justify-center h-[32px] px-[12px] mx-[4px] rounded-full bg-light-grey"
      accessibilityRole="button"
      onPress={() => {
        if (kept) store.set(selectTabAtom, kept.id)
        else store.set(keepTabAtom, nameTab(tab, reduxStore.getState().user.bible))
        router.dismissTo('/')
      }}
    >
      <Text className="font-bold text-[13px]">{t(kept ? 'tabs.seeKept' : 'tabs.keep')}</Text>
    </TouchableBox>
  )
}
