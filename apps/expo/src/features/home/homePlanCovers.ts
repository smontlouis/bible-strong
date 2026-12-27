import { useQuery } from '@tanstack/react-query'
import { useSelector } from 'react-redux'
import type { OnlinePlan } from '~common/types'
import { hasPlanParticipation } from '~features/plans/planProgress'
import { doc, firebaseDb, getDoc } from '~helpers/firebase'
import type { ResourceLanguage } from '~helpers/databaseTypes'
import { remoteQueryOptions } from '~helpers/queryOptions'
import { storage } from '~helpers/storage'
import { useAppResourceLanguage } from '~helpers/useLanguage'
import type { RootState } from '~redux/modules/reducer'

const DAY = 24 * 60 * 60 * 1000

/** The BibleProject year plan is in the app: its cover needs no read. */
const BUNDLED_PLAN: Record<ResourceLanguage, string> = {
  fr: 'bible-project-plan',
  en: 'bible-project-plan-en',
}

/**
 * The plans the home shows by their cover, from a few days to a year. A choice rather than the
 * catalogue: reading that loads every plan with its picture, too much for each opening of the app.
 */
export const homePlanIds = (language: ResourceLanguage) => [
  `bibleproject-how-to-read-the-bible-${language}`,
  BUNDLED_PLAN[language],
  `bible-strong-mark-${language}`,
  `bibleproject-character-of-god-${language}`,
  `bible-strong-proverbs-${language}`,
  `bibleproject-gospels-${language}`,
  `tyndale-chronological-bible-${language}`,
]

type StoredPlans = { readAt: number; plans: OnlinePlan[] }

const storageKey = (language: ResourceLanguage) => `home.planCovers.${language}`

const readStored = (language: ResourceLanguage): StoredPlans | undefined => {
  try {
    const stored = JSON.parse(storage.getString(storageKey(language)) ?? 'null') as StoredPlans
    return Array.isArray(stored?.plans) && stored.plans.length ? stored : undefined
  } catch {
    return undefined
  }
}

/** One read per plan. A plan withdrawn from the catalogue, or a read that fails, is left out. */
const fetchHomePlans = async (language: ResourceLanguage): Promise<OnlinePlan[]> => {
  const reads = await Promise.allSettled(
    homePlanIds(language)
      .filter(id => id !== BUNDLED_PLAN[language])
      .map(id => getDoc(doc(firebaseDb, 'plans', id)))
  )
  const plans = reads.flatMap(read => {
    const plan = read.status === 'fulfilled' && (read.value.data() as OnlinePlan | undefined)
    return plan ? [plan] : []
  })
  if (!plans.length) throw new Error('Reading plans are unavailable')
  if (reads.every(read => read.status === 'fulfilled'))
    storage.set(storageKey(language), JSON.stringify({ readAt: Date.now(), plans }))
  return plans
}

/** The home's plans the reader has not started, kept on the device and read again once a day. */
export const useHomePlanCovers = (): OnlinePlan[] => {
  const language = useAppResourceLanguage()
  const local = useSelector((state: RootState) => state.plan.myPlans)
  const ongoing = useSelector((state: RootState) => state.plan.ongoingPlans)
  const { data = [] } = useQuery({
    queryKey: ['home-plan-covers', language],
    queryFn: () => fetchHomePlans(language),
    initialData: () => readStored(language)?.plans,
    initialDataUpdatedAt: () => readStored(language)?.readAt,
    staleTime: DAY,
    ...remoteQueryOptions,
  })
  return homePlanIds(language).flatMap(id => {
    if (ongoing.some(item => item.id === id && hasPlanParticipation(item))) return []
    const plan = data.find(item => item.id === id) ?? local.find(item => item.id === id)
    return plan ? [plan] : []
  })
}
