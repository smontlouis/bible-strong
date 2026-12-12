import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { Pressable } from 'react-native'

import Box, { HStack, VStack } from '~common/ui/Box'
import Card from '~common/ui/Card'
import { FeatherIcon } from '~common/ui/Icon'
import ListSection from '~common/ui/ListSection'
import Text from '~common/ui/Text'

import { HexBadge } from './HexBadge'
import { HexBadgeCard } from './HexBadgeCard'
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

/** « Argent II », or « À débloquer » before the first level. */
export const rankName = (rank: BadgeRank | undefined, t: TFunction) => {
  if (!rank) return t('journey.badge.locked')
  return `${t(`journey.badge.${rank.metal}`)} ${ROMAN[rank.pip - 1] ?? rank.pip}`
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
 * « Étapes » as badges: one hexagon per verb of the study, framed like the cards, which rises
 * through nine levels: bronze, silver and gold, three chevrons each. Seven badges that grow, not a
 * wall of trophies. The grid stays still; the opened badge moves.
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
      <HStack className="flex-wrap justify-center" style={{ rowGap: 18, columnGap: 6 }}>
        {families.map(family => {
          const rank = familyRank(family)
          const progress = progressOf(family)
          return (
            <Pressable
              key={family.id}
              accessibilityRole="button"
              accessibilityLabel={`${t(`journey.steps.families.${family.id}.name`)}, ${rankName(rank, t)}`}
              onPress={() => onSelect(family.id)}
              style={({ pressed }) => ({ width: '31%', opacity: pressed ? 0.7 : 1 })}
            >
              <VStack className="items-center gap-[2px]">
                <HexBadge family={family.id} rank={rank} progress={progress} size={88} />
                <Text className="text-[14px] font-semibold mt-[2px]" numberOfLines={1}>
                  {t(`journey.steps.families.${family.id}.name`)}
                </Text>
                <Text className={`text-[12px] ${rank ? 'text-default' : 'text-grey'}`}>
                  {rankName(rank, t)}
                </Text>
                {family.next !== undefined ? (
                  <Text className="text-[11px] text-grey" style={{ fontVariant: ['tabular-nums'] }}>
                    {`${family.count.toLocaleString(i18n.language)} / ${family.next.toLocaleString(i18n.language)}`}
                  </Text>
                ) : (
                  <Text className="text-[11px] text-grey">{t('journey.steps.allReached')}</Text>
                )}
              </VStack>
            </Pressable>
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
      <Card className="items-center gap-[10px] px-[20px] pt-[8px] pb-[24px]">
        <HexBadgeCard key={family.id} family={family} width={196} />
        <Text className="text-[12px] text-grey -mt-[22px]">{t('journey.steps.flip')}</Text>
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
          const tierRank = badgeRank(index)
          return (
            <Pressable
              key={threshold}
              accessibilityRole={tier?.target ? 'button' : undefined}
              disabled={!tier?.target}
              onPress={() => tier?.target && onOpen(tier.target)}
              style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
            >
              <HStack className="items-center gap-[12px] px-[14px] py-[10px]">
                <HexBadge family={family.id} rank={tier ? tierRank : undefined} size={36} />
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
