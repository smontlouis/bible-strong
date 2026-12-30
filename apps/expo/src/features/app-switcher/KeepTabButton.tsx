import { useState } from 'react'
import { useGlobalSearchParams, useIsFocused, usePathname, useRouter } from 'expo-router'
import { useAtomValue, useStore } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import { useStore as useReduxStore } from 'react-redux'
import { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated'
import { AnimatedBox, TouchableBox } from '~common/ui/Box'
import { AnimatedText } from '~common/ui/Text'
import { toast } from '~helpers/toast'
import type { NavigableRoute } from '~navigation/publicRouteNormalization'
import type { RootState } from '~redux/modules/reducer'
import { isBibleText } from '~state/tabFollowing'
import {
  activeGroupAtom,
  hasReaderColumnsAtom,
  keepTabAtom,
  leadTabIdAtom,
  showTextVerseAtom,
  sideBySideTabsAtom,
  tabsAtom,
  type TabItem,
} from '~state/tabs'
import { useHeaderSurface } from './headerSurface'
import { createRouteTab, findSameTab, nameTab } from './routeTab'
import { findTextShowing, getAskedVerse } from './textShowing'
import { useSlideNewTab } from './utils/useSlideNewTab'

/** Whether Tabs are kept together here, but read one at a time: on a phone. */
export const useKeepsTabsAlone = () => {
  const isOn = useAtomValue(sideBySideTabsAtom)
  const hasColumns = useAtomValue(hasReaderColumnsAtom)
  return isOn && !hasColumns
}

type Props = {
  /** What the sheet shows, as a Tab. */
  tab: TabItem | undefined
  /** The Tab that shows it already, when it is not one like it. */
  keptTabId?: string
  /** Closes the sheet, then goes on. */
  leave: (then: () => void) => void
  /** Before going to the Tab that shows it. */
  onSee?: () => void
  /** In a header short of room. */
  isShort?: boolean
}

/** Sets what a sheet shows aside in a Tab, kept with the one under it; already kept, goes to it. */
export function KeepTabButton({ tab, keptTabId, leave, onSee, isShort }: Props) {
  const { t } = useTranslation()
  const store = useStore()
  const reduxStore = useReduxStore<RootState>()
  const tabs = useAtomValue(tabsAtom)
  const isOn = useKeepsTabsAlone()
  const { triggerSlideNewTab } = useSlideNewTab()
  if (!isOn || !tab) return null
  const kept = keptTabId ?? findSameTab(tabs, tab)?.id
  const label = t(kept ? 'tabs.seeKept' : 'tabs.keep')
  const shownLabel = kept && isShort ? t('tabs.seeKeptShort') : label
  const press = () => {
    if (kept) {
      leave(() => {
        onSee?.()
        triggerSlideNewTab(kept)
      })
      return
    }
    leave(() => {
      store.set(keepTabAtom, nameTab(tab, reduxStore.getState().user.bible), true)
      toast.success(t('tabs.kept'))
    })
  }
  return (
    <TouchableBox
      testID="keep-tab"
      className="shrink-0 mx-[4px]"
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={press}
    >
      {/* Another word shown in the same sheet may be kept already: the pill takes its new width. */}
      <AnimatedBox
        className="items-center justify-center h-[32px] px-[13px] rounded-full bg-light-primary overflow-hidden"
        layout={LinearTransition.duration(180)}
      >
        <AnimatedText
          key={shownLabel}
          className="text-[13px] font-bold text-link"
          numberOfLines={1}
          entering={FadeIn.duration(180)}
          exiting={FadeOut.duration(80)}
        >
          {shownLabel}
        </AnimatedText>
      </AnimatedBox>
    </TouchableBox>
  )
}

/** In the header of a page opened from a Tab: keeps that page. */
export default function RouteKeepButton({ isShort }: Pick<Props, 'isShort'>) {
  const surface = useHeaderSurface()
  const isOn = useKeepsTabsAlone()
  return isOn && surface?.kind === 'panel' && surface.isPassing ? (
    <RouteKeep isShort={isShort} />
  ) : null
}

/** The page the header stands on, which stays the same while the sheet goes away. */
const useShownRoute = (): NavigableRoute => {
  const pathname = usePathname()
  const params = useGlobalSearchParams()
  const isFocused = useIsFocused()
  const current = JSON.stringify({ pathname, params })
  const [shown, setShown] = useState(current)
  if (isFocused && pathname !== '/' && current !== shown) setShown(current)
  return JSON.parse(shown) as NavigableRoute
}

function RouteKeep({ isShort }: Pick<Props, 'isShort'>) {
  const router = useRouter()
  const store = useStore()
  const route = useShownRoute()
  const group = useAtomValue(activeGroupAtom)
  const leadTabId = useAtomValue(leadTabIdAtom)
  const tab = createRouteTab(route)
  // A verse of the text kept with the Tab under the sheet is found in that text.
  const lead = group.tabs.find(({ id }) => id === leadTabId)
  const verse = isBibleText(tab) ? getAskedVerse(tab, route) : 0
  const shown =
    isBibleText(tab) && isBibleText(lead) && verse > 0
      ? findTextShowing([lead], tab, verse, route)
      : undefined
  return (
    <KeepTabButton
      tab={tab}
      isShort={isShort}
      keptTabId={shown?.text.id}
      leave={then => {
        router.dismissTo('/')
        then()
      }}
      onSee={() => {
        if (shown) store.set(showTextVerseAtom, { tabId: shown.text.id, verse: shown.verse })
      }}
    />
  )
}
