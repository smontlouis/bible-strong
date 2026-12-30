import { useAtomValue, useSetAtom } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import Svg, { Path } from 'react-native-svg'
import { TouchableBox } from '~common/ui/Box'
import { getTabChain } from '~state/tabFollowing'
import { activeGroupAtom, sideBySideTabsAtom, toggleTabChainAtom } from '~state/tabs'
import { useTheme } from '~themes/ThemeProvider'
import { useHeaderSurface } from './headerSurface'

/** The chain of a Tab kept with a text. */
export default function HeaderTabActions() {
  const isOn = useAtomValue(sideBySideTabsAtom)
  const surface = useHeaderSurface()
  return isOn && surface?.kind === 'tab' ? <TabChain tabId={surface.tabId} /> : null
}

const CHAINS = {
  on: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  off: 'M18.8 12.3l1.7-1.7a5 5 0 0 0-7.1-7.1l-1.7 1.7M5.2 11.8l-1.7 1.7a5 5 0 0 0 7.1 7.1l1.7-1.8M8 2v3M2 8h3M16 19v3M19 16h3',
}

/** A chain, whole and blue or cut and grey. */
export function ChainIcon({ chain, size }: { chain: 'on' | 'off'; size: number }) {
  const theme = useTheme()
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={chain === 'on' ? theme.colors.primary : theme.colors.grey}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <Path d={CHAINS[chain]} />
    </Svg>
  )
}

/** Whether the Tab follows the text that leads. Pressed, its chain is cut or restored. */
function TabChain({ tabId }: { tabId: string }) {
  const { t } = useTranslation()
  const chain = getTabChain(useAtomValue(activeGroupAtom), tabId)
  const toggle = useSetAtom(toggleTabChainAtom)
  if (!chain) return null
  return (
    <TouchableBox
      className="items-center justify-center w-[32px] h-[32px] rounded-[8px] hover:bg-light-grey"
      hitSlop={6}
      accessibilityRole="switch"
      accessibilityLabel={t('tabs.follow')}
      accessibilityState={{ checked: chain === 'on' }}
      dataSet={{ title: t(chain === 'on' ? 'tabs.unlink' : 'tabs.link') }}
      onPress={() => toggle(tabId)}
    >
      <ChainIcon chain={chain} size={17} />
    </TouchableBox>
  )
}
