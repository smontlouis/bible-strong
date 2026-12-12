import { useTranslation } from 'react-i18next'
import { Pressable } from 'react-native'

import Box, { HStack, VStack } from '~common/ui/Box'
import Card from '~common/ui/Card'
import { FeatherIcon } from '~common/ui/Icon'
import ListSection from '~common/ui/ListSection'
import Text from '~common/ui/Text'

import { Cairn } from './JourneyIcons'
import { formatJourneyDate, stepItemLabel } from './journeyFormat'
import type { StepFamily, StepFamilyId, StepTarget } from './steps'

const tierName = (
  family: StepFamily,
  threshold: number,
  t: (key: string, options?: object) => string
) => t(`journey.steps.families.${family.id}.tier`, { count: threshold })

/**
 * « Étapes »: a cairn per verb of the study (Jos 4:6-7). Each stone is a dated tier, and each
 * tier opens what laid it: the chapter, the verse of the note, the card. The stones to come are
 * barely drawn: no grid of empty boxes to fill.
 */
export const StepsList = ({
  families,
  onSelect,
}: {
  families: StepFamily[]
  onSelect: (id: StepFamilyId) => void
}) => {
  const { t, i18n } = useTranslation()
  return (
    <VStack className="gap-[10px]">
      <Text className="text-[14px] leading-[20px] text-grey px-[4px] mb-[4px]">
        {t('journey.steps.intro')}
      </Text>
      {families.map(family => {
        const last = family.reached[0]
        return (
          <Card key={family.id}>
            <Pressable
              accessibilityRole="button"
              onPress={() => onSelect(family.id)}
              style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
            >
              <HStack className="items-center gap-[14px] px-[14px] py-[12px]">
                <Box className="w-[44px] h-[60px] items-center justify-end">
                  <Cairn total={family.thresholds.length} laid={family.reached.length} />
                </Box>
                <VStack className="flex-1 min-w-0 gap-[3px]">
                  <HStack className="items-baseline justify-between gap-[8px]">
                    <Text className="text-[16px] font-semibold">
                      {t(`journey.steps.families.${family.id}.name`)}
                    </Text>
                    <Text className="text-[12px] text-grey">
                      {t('journey.steps.stones', {
                        laid: family.reached.length,
                        total: family.thresholds.length,
                      })}
                    </Text>
                  </HStack>
                  <Text className="text-[13px] leading-[18px] text-link" numberOfLines={2}>
                    {last
                      ? t('journey.steps.last', {
                          tier: tierName(family, last.threshold, t),
                          item: stepItemLabel(last.item, t),
                          date: formatJourneyDate(last.date, i18n.language),
                        })
                      : t('journey.steps.none')}
                  </Text>
                  {family.next !== undefined && (
                    <Text className="text-[12px] leading-[16px] text-grey">
                      {t('journey.steps.next', {
                        tier: tierName(family, family.next, t),
                        count: family.count,
                        threshold: family.next,
                      })}
                    </Text>
                  )}
                </VStack>
                <FeatherIcon name="chevron-right" size={18} color="grey" />
              </HStack>
            </Pressable>
          </Card>
        )
      })}
    </VStack>
  )
}

/** One family: its cairn, how far to the next stone, and the dated way already walked. */
export const StepFamilyDetail = ({
  family,
  onOpen,
}: {
  family: StepFamily
  onOpen: (target: StepTarget) => void
}) => {
  const { t, i18n } = useTranslation()
  const previous = family.reached[0]?.threshold ?? 0
  const progress =
    family.next !== undefined
      ? Math.min(1, (family.count - previous) / Math.max(family.next - previous, 1))
      : 1
  return (
    <VStack className="gap-[24px]">
      <Card className="items-center gap-[12px] px-[20px] py-[24px]">
        <Cairn
          total={family.thresholds.length}
          laid={family.reached.length}
          width={64}
          stoneHeight={10}
          gap={3}
        />
        <VStack className="items-center">
          <Text className="text-[34px] font-bold" style={{ fontVariant: ['tabular-nums'] }}>
            {family.count.toLocaleString(i18n.language)}
          </Text>
          <Text className="text-[15px] text-center">
            {t(`journey.steps.families.${family.id}.unit`, { count: family.count })}
          </Text>
        </VStack>
        <Text className="text-[14px] text-grey">
          {t('journey.steps.stonesLaid', {
            laid: family.reached.length,
            total: family.thresholds.length,
          })}
        </Text>
        {family.next !== undefined && (
          <VStack className="w-full gap-[6px]">
            <Box className="h-[6px] rounded-full overflow-hidden bg-opacity5">
              <Box
                className="h-[6px] rounded-full bg-primary"
                style={{ width: `${progress * 100}%` }}
              />
            </Box>
            <Text className="text-[12px] text-grey text-center">
              {t('journey.steps.nextStone', { tier: tierName(family, family.next, t) })}
            </Text>
          </VStack>
        )}
      </Card>
      {family.reached.length > 0 ? (
        <ListSection
          title={t('journey.steps.walked')}
          separatorInset={80}
          className="mx-[0px] mb-[0px]"
        >
          {family.reached.map(tier => (
            <Pressable
              key={tier.threshold}
              accessibilityRole={tier.target ? 'button' : undefined}
              disabled={!tier.target}
              onPress={() => tier.target && onOpen(tier.target)}
              style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
            >
              <HStack className="items-center gap-[14px] px-[14px] py-[12px]">
                <Box className="min-w-[52px] items-center rounded-full bg-light-primary py-[6px] px-[8px]">
                  <Text className="text-[13px] font-semibold text-link">
                    {tier.threshold.toLocaleString(i18n.language)}
                  </Text>
                </Box>
                <VStack className="flex-1 min-w-0 gap-[2px]">
                  <Text className="text-[15px]" numberOfLines={2}>
                    {stepItemLabel(tier.item, t)}
                  </Text>
                  <Text className="text-[12px] text-grey">
                    {t('journey.steps.on', { date: formatJourneyDate(tier.date, i18n.language) })}
                  </Text>
                </VStack>
                {tier.target && <FeatherIcon name="chevron-right" size={16} color="grey" />}
              </HStack>
            </Pressable>
          ))}
        </ListSection>
      ) : (
        <Text className="text-[14px] text-grey px-[4px]">{t('journey.steps.noneYet')}</Text>
      )}
      <Text className="text-[14px] leading-[22px] text-grey text-center italic px-[4px]">
        {t('journey.steps.quote')}
      </Text>
    </VStack>
  )
}
