import { Asset } from 'expo-asset'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Platform } from 'react-native'
import { useDispatch, useSelector } from 'react-redux'
import Link from '~common/Link'
import type { Plan } from '~common/types'
import Box from '~common/ui/Box'
import Card from '~common/ui/Card'
import Text from '~common/ui/Text'
import { ListSeparator } from '~common/ui/ListSection'
import {
  useComputedPlanItems,
  useDownloadFollowedPlans,
  useUpdatePlans,
} from '~features/plans/plan.hooks'
import { getEditorialKind } from '~features/plans/readingCalendar'
import { hasPlanParticipation } from '~features/plans/planProgress'
import FollowedPlanCard from '~features/plans/FollowedPlanCard'
import useLanguage from '~helpers/useLanguage'
import { addPlan } from '~redux/modules/plan'
import type { RootState } from '~redux/modules/reducer'
import HomePlanRow from './HomePlanRow'
import HomeSectionTitle from './HomeSectionTitle'
import { useHomePlanCovers } from './homePlanCovers'
import { useOffersPlanCreation } from './useOffersPlanCreation'

/** Where the text of a `FollowedPlanCard` row starts: its padding, its 40-point cover and the gap. */
const FOLLOWED_PLAN_TEXT_INSET = 16 + 40 + 12

const readResponseText = async (response: Response): Promise<string> => {
  if (!response.ok) {
    throw new Error(`Failed to load bundled plan: HTTP ${response.status}`)
  }
  return response.text()
}

const loadBibleProjectPlan = async (lang: string): Promise<Plan | undefined> => {
  const [asset] = await Asset.loadAsync(
    lang === 'fr'
      ? // eslint-disable-next-line @typescript-eslint/no-require-imports
        require('~assets/plans/bible-project-plan.txt')
      : // eslint-disable-next-line @typescript-eslint/no-require-imports
        require('~assets/plans/bible-project-plan-en.txt')
  )

  let serialized: string | undefined
  if (Platform.OS === 'web') {
    const response = await fetch(asset.uri)
    serialized = await readResponseText(response)
  } else if (asset.localUri) {
    const FileSystem = await import('expo-file-system/legacy')
    serialized = await FileSystem.readAsStringAsync(asset.localUri)
  }

  return serialized ? (JSON.parse(serialized) as Plan) : undefined
}

const useGetFirstPlans = () => {
  const lang = useLanguage()
  const planId = lang === 'fr' ? 'bible-project-plan' : 'bible-project-plan-en'
  const hasPlan = useSelector((state: RootState) =>
    state.plan.myPlans.some(plan => plan.id === planId)
  )
  const dispatch = useDispatch()
  useEffect(() => {
    if (hasPlan) return
    let active = true
    void loadBibleProjectPlan(lang)
      .then(plan => {
        if (active && plan) dispatch(addPlan(plan))
      })
      .catch(error => console.warn('[Home] Could not load bundled reading plan', error))
    return () => {
      active = false
    }
  }, [hasPlan, lang, dispatch])
}

/** « Tout voir », the way to the plans: the reader's, the catalogue and « Créer mon plan ». */
const SeeAllPlans = () => {
  const { t } = useTranslation()
  return (
    <Link
      route="Plans"
      className="py-[12px]"
      accessibilityLabel={`${t('history.seeAll')} · ${t('readingPlans.tab')}`}
    >
      <Text className="text-link text-[13px] font-bold">{t('history.seeAll')}</Text>
    </Link>
  )
}

/** Reading plans the reader has started, with their participation. */
const useFollowedPlans = () => {
  const plans = useComputedPlanItems()
  const participations = useSelector((state: RootState) => state.plan.ongoingPlans)
  return plans.flatMap(plan => {
    const participation = participations.find(item => item.id === plan.id)
    return getEditorialKind(plan) === 'reading-plan' &&
      participation &&
      hasPlanParticipation(participation)
      ? [{ plan, participation }]
      : []
  })
}

/**
 * « Plans de lecture » on the home: the plans the reader follows as rows, then covers of plans to
 * start. Progress syncs but plan content is per device, so the home downloads the content of
 * followed plans this device lacks.
 */
const PlanHome = () => {
  const { t } = useTranslation()
  const followed = useFollowedPlans()
  const covers = useHomePlanCovers()
  const showCreate = useOffersPlanCreation()
  useUpdatePlans()
  useGetFirstPlans()
  useDownloadFollowedPlans()

  return (
    <>
      <HomeSectionTitle title={t('readingPlans.tab')} action={<SeeAllPlans />} />
      {followed.length > 0 && (
        <Box className="px-[20px] pb-[12px]">
          <Card>
            {followed.map(({ plan, participation }, index) => (
              <Box key={plan.id}>
                {index > 0 && <ListSeparator inset={FOLLOWED_PLAN_TEXT_INSET} />}
                <FollowedPlanCard plan={plan} participation={participation} />
              </Box>
            ))}
          </Card>
        </Box>
      )}
      <HomePlanRow plans={covers} showCreate={showCreate} />
    </>
  )
}

export default PlanHome
