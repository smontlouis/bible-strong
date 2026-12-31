import { PrimitiveAtom } from 'jotai/vanilla'
import { useTopBarArea } from '~helpers/useTopBarArea'
import { SheetHeader, SheetScrollView, type SheetRef } from '~common/sheet'
import Sheet from '~common/ContextualPanel/ContextualSheet'
import { useAtom, useAtomValue } from 'jotai/react'
import React from 'react'
import { Platform, ScrollView } from 'react-native'
import { useTabColumnWidth } from '../../tabColumnWidth'
import { useTranslation } from 'react-i18next'
import Empty from '~common/Empty'
import Header from '~common/Header'
import Box, { useLeftInsetToClear, useRightInsetToClear } from '~common/ui/Box'
import { useBottomBarHeightInTab } from '~features/app-switcher/context/TabContext'
import PlanItem from '~features/plans/MyPlanListScreen/MyPlanItem'
import { useComputedPlanItems } from '~features/plans/plan.hooks'
import { NewTab, TabItem } from '../../../../state/tabs'
import { useFillNewTab } from '../../useFillNewTab'
import { useWindowHeader } from '../../WindowHeader'
import NewTabContent from './NewTabContent'
import OpenTabs from './OpenTabs'
import { useTheme } from '~themes/ThemeProvider'
import SheetWell from '~common/ui/SheetWell'
import { ListSeparator } from '~common/ui/ListSection'
export interface NewTabScreenProps {
  newAtom: PrimitiveAtom<NewTab>
}

const NewTabScreen = ({ newAtom }: NewTabScreenProps) => {
  const { t } = useTranslation()
  const theme = useTheme()
  // The page keeps clear of a side safe area (a folded iPhone Duo's camera column).
  const leftInset = useLeftInsetToClear()
  const rightInset = useRightInsetToClear()
  const topBar = useTopBarArea()
  const width = useTabColumnWidth()
  // Matches the phone layout of NewTabContent (available width under 660px, native only).
  const dense = Platform.OS !== 'web' && width < 660
  const { bottomBarHeight } = useBottomBarHeightInTab()
  const [, setTab] = useAtom(newAtom as unknown as PrimitiveAtom<TabItem>)
  const planSelectorRef = React.useRef<SheetRef>(null)
  const plans = useComputedPlanItems()

  // Beside others, it is moved and closed by the same header as them (ADR-0137).
  const isWindow = useWindowHeader()
  const isBeside = !!useFillNewTab(useAtomValue(newAtom).id)?.isBeside && isWindow

  return (
    <Box className="flex-1 bg-canvas">
      {isBeside && <Header title={t('tabs.new')} />}
      <ScrollView
        style={{
          flex: 1,
          backgroundColor: theme.colors.canvas,
        }}
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, paddingLeft: leftInset, paddingRight: rightInset }}
      >
        <Box
          className="w-full self-center"
          style={{
            maxWidth: 800,
            paddingHorizontal: dense ? 20 : 24,
            paddingTop: isBeside ? 24 : topBar.top + (dense ? 24 : 44),
            paddingBottom: bottomBarHeight + 40,
          }}
        >
          {isBeside && <OpenTabs newAtom={newAtom} />}
          <NewTabContent
            tabAtom={newAtom as unknown as PrimitiveAtom<TabItem>}
            onPlanPress={() => planSelectorRef.current?.present()}
          />
        </Box>
      </ScrollView>
      <Sheet ref={planSelectorRef} snapPoints={[1]} header={<SheetHeader title={t('Plans')} />}>
        <SheetScrollView>
          {plans.length ? (
            <SheetWell className="mx-[20px] my-[20px]">
              {plans.map((plan, index) => (
                <React.Fragment key={plan.id}>
                  {index > 0 && <ListSeparator />}
                  <PlanItem
                    {...plan}
                    onPress={() => {
                      planSelectorRef.current?.dismiss()
                      setTab(tab => ({
                        ...tab,
                        title: plan.title,
                        type: 'plan',
                        data: { planId: plan.id },
                      }))
                    }}
                  />
                </React.Fragment>
              ))}
            </SheetWell>
          ) : (
            <Empty
              icon={require('~assets/images/empty-state-icons/plan.svg')}
              message={t("Vous n'avez aucun plan...")}
            />
          )}
        </SheetScrollView>
      </Sheet>
    </Box>
  )
}

export default NewTabScreen
