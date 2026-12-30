import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Link from '~common/Link'
import type { OnlinePlan } from '~common/types'
import Box from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { useReadingPlanRow } from '~features/plans/useReadingPlanRow'
import { HomeGrid, useHomeLayout } from './homeLayout'
import HomeRow from './HomeRow'
import HomeSeeAllTile from './HomeSeeAllTile'

/** Widths of a phone's row: a cover as wide as an Explorer card, the ways to other pages narrower. */
const COVER_WIDTH = 168
const WAY_WIDTH = 132
/** The covers are drawn at 16:9. */
const COVER_HEIGHT = 94
/** Behind the reader who writes a plan: a picture like the covers beside it, in every theme. */
const WRITER_BACKGROUND = '#ffd8cf'
/** On a wider home the covers stand in one line; « Tout voir » leads to the others. */
const WIDE_COLUMNS = 3

const PlanTile = ({
  title,
  detail,
  label,
  width,
  onPress,
  children,
}: {
  title: string
  detail: string
  label: string
  width?: number
  onPress: () => void
  /** The picture above the title. */
  children: ReactNode
}) => (
  <Link
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={label}
    className="rounded-[16px] bg-surface overflow-hidden"
    style={{ width: width ?? '100%' }}
  >
    <Box style={{ height: COVER_HEIGHT }}>{children}</Box>
    {/* Room for two lines of title, so the tiles of a row keep one height. */}
    <Box className="px-[12px] pt-[10px] pb-[12px] gap-[3px] min-h-[79px]">
      <Text className="text-[15px] leading-[19px] font-bold" numberOfLines={2}>
        {title}
      </Text>
      <Text className="text-grey text-[13px]" numberOfLines={1}>
        {detail}
      </Text>
    </Box>
  </Link>
)

const CoverTile = ({ plan, width }: { plan: OnlinePlan; width?: number }) => {
  const { image, detail, open } = useReadingPlanRow(plan, 'discover')
  return (
    <PlanTile
      title={plan.title}
      detail={detail}
      label={`${plan.title}, ${detail}`}
      width={width}
      onPress={open}
    >
      {image ? (
        <Image
          source={{ uri: image }}
          contentFit="cover"
          accessible={false}
          style={{ width: '100%', height: '100%' }}
        />
      ) : (
        <Box className="flex-1 items-center justify-center">
          <FeatherIcon name="book-open" size={24} color="primary" />
        </Box>
      )}
    </PlanTile>
  )
}

const CreateTile = ({ width }: { width?: number }) => {
  const { t } = useTranslation()
  const router = useRouter()
  return (
    <PlanTile
      title={t('customPlan.cta')}
      detail={t('customPlan.tileDetail')}
      label={t('customPlan.cta')}
      width={width}
      onPress={() => router.push('/plan-create')}
    >
      <Box className="flex-1 pt-[6px]" style={{ backgroundColor: WRITER_BACKGROUND }}>
        <Image
          source={require('~assets/images/new-tab/notes-writer.webp')}
          contentFit="contain"
          contentPosition="bottom"
          accessible={false}
          style={{ flex: 1 }}
        />
        <Box
          className="absolute top-[8px] right-[8px] w-[26px] h-[26px] rounded-full items-center justify-center"
          style={{ backgroundColor: '#ffffff' }}
        >
          <FeatherIcon name="plus" size={17} color="primary" />
        </Box>
      </Box>
    </PlanTile>
  )
}

/**
 * Plans to start, by their cover, after the way to create one for a reader who never has. A phone
 * scrolls them in one row, which ends in the way to every plan; a wider home shows one line of three.
 */
const HomePlanRow = ({ plans, showCreate }: { plans: OnlinePlan[]; showCreate: boolean }) => {
  const { t } = useTranslation()
  const { wide } = useHomeLayout()
  if (!plans.length && !showCreate) return null

  if (wide)
    return (
      <HomeGrid columns={WIDE_COLUMNS}>
        {showCreate && <CreateTile />}
        {plans.slice(0, WIDE_COLUMNS - (showCreate ? 1 : 0)).map(plan => (
          <CoverTile key={plan.id} plan={plan} />
        ))}
      </HomeGrid>
    )

  return (
    <HomeRow label={t('readingPlans.explorePlans')}>
      {showCreate && <CreateTile width={WAY_WIDTH} />}
      {plans.map(plan => (
        <CoverTile key={plan.id} plan={plan} width={COVER_WIDTH} />
      ))}
      <HomeSeeAllTile route="Plans" hint={t('readingPlans.tab')} width={WAY_WIDTH} />
    </HomeRow>
  )
}

export default HomePlanRow
