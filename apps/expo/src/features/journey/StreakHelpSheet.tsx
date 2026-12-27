import { Fragment, type ReactNode, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Sheet, SheetHeader, SheetView, type SheetRef } from '~common/sheet'
import Box, { HStack, VStack } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import IconTile from '~common/ui/IconTile'
import SheetWell from '~common/ui/SheetWell'
import Text from '~common/ui/Text'

import { LampIcon, OilVialIcon } from './JourneyIcons'
import { STREAK_RULES, type Streak } from './streak'

/**
 * « Comment fonctionne une série »: the rules of the lamp, opened from the (i) of the Série tab so
 * that the tab itself shows only the lamp, the days and what to do today.
 */
const StreakHelpSheet = ({
  sheetRef,
  streak,
}: {
  sheetRef: RefObject<SheetRef | null>
  streak: Streak
}) => {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()

  const blocks: { key: string; icon: ReactNode; title: string; body: string; note?: string }[] = [
    {
      key: 'counts',
      icon: <LampIcon status="lit" size={20} />,
      title: t('journey.streak.help.countsTitle'),
      body: `${t('journey.streak.help.counts')} ${t('journey.streak.help.elsewhere')}`,
    },
    {
      key: 'missed',
      icon: <FeatherIcon name="rotate-ccw" size={17} color="primary" />,
      title: t('journey.streak.help.missedTitle'),
      body: t('journey.streak.help.missed', { count: STREAK_RULES.catchUpDays }),
    },
    {
      key: 'reserves',
      icon: <OilVialIcon full size={20} />,
      title: t('journey.streak.help.reservesTitle'),
      body: t('journey.streak.help.reserves', { count: STREAK_RULES.maxReserves }),
      note:
        streak.nextReserveIn === null
          ? t('journey.streak.reservesFull', { count: streak.reserves })
          : t('journey.streak.nextReserve', {
              reserves: streak.reserves,
              count: streak.nextReserveIn,
            }),
    },
    {
      key: 'out',
      icon: <LampIcon status="out" size={20} />,
      title: t('journey.streak.outTitle'),
      body: t('journey.streak.help.out'),
    },
  ]

  return (
    <Sheet ref={sheetRef} header={<SheetHeader title={t('journey.streak.help.title')} />}>
      <SheetView className="px-[16px] pt-[16px]" style={{ paddingBottom: insets.bottom + 16 }}>
        <SheetWell>
          {blocks.map((block, index) => (
            <Fragment key={block.key}>
              {index > 0 && (
                <Box
                  className="ml-[60px] border-separator"
                  style={{ borderTopWidth: StyleSheet.hairlineWidth }}
                />
              )}
              <HStack className="gap-[14px] px-[16px] py-[14px]">
                <Box accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  <IconTile tint="primary">{block.icon}</IconTile>
                </Box>
                <VStack className="flex-1 min-w-0 gap-[2px]">
                  <Text className="text-[15px] font-semibold">{block.title}</Text>
                  <Text className="text-[14px] leading-[20px] text-grey">{block.body}</Text>
                  {!!block.note && (
                    <Text className="text-[14px] leading-[20px] font-semibold mt-[4px]">
                      {block.note}
                    </Text>
                  )}
                </VStack>
              </HStack>
            </Fragment>
          ))}
        </SheetWell>
      </SheetView>
    </Sheet>
  )
}

export default StreakHelpSheet
