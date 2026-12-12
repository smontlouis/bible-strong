import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { Pressable } from 'react-native'

import Box, { HStack, VStack } from '~common/ui/Box'
import Card from '~common/ui/Card'
import { FeatherIcon } from '~common/ui/Icon'
import ListSection from '~common/ui/ListSection'
import Text from '~common/ui/Text'

import { StepBadge } from './JourneyIcons'
import { formatJourneyDate, stepItemLabel } from './journeyFormat'
import {
  badgeRank,
  familyRank,
  type BadgeRank,
  type StepFamily,
  type StepFamilyId,
  type StepTarget,
} from './steps'

const ROMAN = ['I', 'II', 'III']

const tierName = (family: StepFamily, threshold: number, t: TFunction) =>
  t(`journey.steps.families.${family.id}.tier`, { count: threshold })

/** « Argent II », « Couronne », or « À débloquer » before the first tier. */
export const rankName = (rank: BadgeRank | undefined, t: TFunction) => {
  if (!rank) return t('journey.badge.locked')
  const metal = t(`journey.badge.${rank.metal}`)
  return rank.metal === 'crown' ? metal : `${metal} ${ROMAN[rank.pip - 1] ?? rank.pip}`
}

/** How far the next tier is, from the last one reached: 0 to 1, and 1 once all are reached. */
const progressOf = (family: StepFamily) => {
  if (family.next === undefined) return 1
  const previous = family.reached[0]?.threshold ?? 0
  return Math.min(1, Math.max(0, (family.count - previous) / Math.max(family.next - previous, 1)))
}

const ProgressBar = ({ progress }: { progress: number }) => (
  <Box className="h-[5px] w-full rounded-full overflow-hidden bg-opacity5">
    <Box className="h-[5px] rounded-full bg-primary" style={{ width: `${progress * 100}%` }} />
  </Box>
)

/**
 * « Étapes » as badges: one per verb of the study, which rises in rank as its tiers are reached,
 * bronze, silver, gold, then the crown. Seven badges that grow, not a wall of trophies.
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
      <HStack className="flex-wrap justify-between" style={{ rowGap: 10 }}>
        {families.map(family => {
          const rank = familyRank(family)
          const progress = progressOf(family)
          return (
            <Card key={family.id} style={{ width: '48.5%' }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${t(`journey.steps.families.${family.id}.name`)}, ${rankName(rank, t)}`}
                onPress={() => onSelect(family.id)}
                style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
              >
                <VStack className="items-center gap-[6px] px-[12px] pt-[16px] pb-[14px]">
                  <StepBadge family={family.id} rank={rank} progress={progress} size={76} />
                  <Text className="text-[16px] font-semibold mt-[2px]">
                    {t(`journey.steps.families.${family.id}.name`)}
                  </Text>
                  <Text className={`text-[13px] ${rank ? 'text-default' : 'text-grey'}`}>
                    {rankName(rank, t)}
                  </Text>
                  {family.next !== undefined ? (
                    <VStack className="w-full gap-[4px] mt-[4px]">
                      <ProgressBar progress={progress} />
                      <Text
                        className="text-[11px] text-grey text-center"
                        style={{ fontVariant: ['tabular-nums'] }}
                      >
                        {`${family.count.toLocaleString(i18n.language)} / ${family.next.toLocaleString(i18n.language)}`}
                      </Text>
                    </VStack>
                  ) : (
                    <Text className="text-[11px] text-grey mt-[4px]">
                      {t('journey.steps.allReached')}
                    </Text>
                  )}
                </VStack>
              </Pressable>
            </Card>
          )
        })}
      </HStack>
    </VStack>
  )
}

/** One badge: its rank, how far the next tier is, and every tier with its date and what won it. */
export const StepFamilyDetail = ({
  family,
  onOpen,
}: {
  family: StepFamily
  onOpen: (target: StepTarget) => void
}) => {
  const { t, i18n } = useTranslation()
  const rank = familyRank(family)
  const progress = progressOf(family)
  const reachedAt = new Map(family.reached.map(tier => [tier.threshold, tier]))
  return (
    <VStack className="gap-[24px]">
      <Card className="items-center gap-[10px] px-[20px] py-[24px]">
        <StepBadge family={family.id} rank={rank} progress={progress} size={132} />
        <Text className="text-[15px] font-semibold">{rankName(rank, t)}</Text>
        <VStack className="items-center">
          <Text className="text-[34px] font-bold" style={{ fontVariant: ['tabular-nums'] }}>
            {family.count.toLocaleString(i18n.language)}
          </Text>
          <Text className="text-[15px] text-center">
            {t(`journey.steps.families.${family.id}.unit`, { count: family.count })}
          </Text>
        </VStack>
        {family.next !== undefined && (
          <VStack className="w-full gap-[6px] mt-[6px]">
            <ProgressBar progress={progress} />
            <Text className="text-[12px] text-grey text-center">
              {t('journey.steps.nextTier', { tier: tierName(family, family.next, t) })}
            </Text>
          </VStack>
        )}
      </Card>
      <ListSection
        title={t('journey.steps.tiers')}
        separatorInset={66}
        className="mx-[0px] mb-[0px]"
      >
        {family.thresholds.map((threshold, index) => {
          const tier = reachedAt.get(threshold)
          const tierRank = badgeRank(index, family.thresholds.length)
          return (
            <Pressable
              key={threshold}
              accessibilityRole={tier?.target ? 'button' : undefined}
              disabled={!tier?.target}
              onPress={() => tier?.target && onOpen(tier.target)}
              style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
            >
              <HStack className="items-center gap-[12px] px-[14px] py-[10px]">
                <StepBadge family={family.id} rank={tier ? tierRank : undefined} size={40} />
                <VStack className="flex-1 min-w-0 gap-[2px]">
                  <HStack className="items-baseline gap-[8px]">
                    <Text className={`text-[15px] font-semibold ${tier ? '' : 'text-grey'}`}>
                      {tierName(family, threshold, t)}
                    </Text>
                    <Text className="text-[12px] text-grey">{rankName(tierRank, t)}</Text>
                  </HStack>
                  {tier ? (
                    <Text className="text-[13px] text-grey" numberOfLines={2}>
                      {t('journey.steps.reachedWith', {
                        item: stepItemLabel(tier.item, t),
                        date: formatJourneyDate(tier.date, i18n.language),
                      })}
                    </Text>
                  ) : (
                    <Text className="text-[13px] text-grey">{t('journey.steps.upcoming')}</Text>
                  )}
                </VStack>
                {tier?.target && <FeatherIcon name="chevron-right" size={16} color="grey" />}
              </HStack>
            </Pressable>
          )
        })}
      </ListSection>
    </VStack>
  )
}
