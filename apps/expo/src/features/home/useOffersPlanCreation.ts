import { useAtom } from 'jotai/react'
import { useEffect } from 'react'
import { useSelector } from 'react-redux'
import atomWithAsyncStorage from '~helpers/atomWithAsyncStorage'
import type { RootState } from '~redux/modules/reducer'

const hasCreatedPlanAtom = atomWithAsyncStorage<boolean>('home.hasCreatedPlan', false)

/**
 * Whether the home offers « Créer mon plan »: only until the reader's first plan of their own,
 * then the page of the plans has it. The plan syncs, so another device knows it too; the device
 * remembers it, so that removing the plan does not bring the offer back.
 */
export const useOffersPlanCreation = () => {
  const [remembered, setRemembered] = useAtom(hasCreatedPlanAtom)
  const hasOwnPlan = useSelector((state: RootState) =>
    state.plan.ongoingPlans.some(plan => Boolean(plan.custom))
  )
  useEffect(() => {
    if (hasOwnPlan && !remembered) setRemembered(true)
  }, [hasOwnPlan, remembered, setRemembered])
  return !hasOwnPlan && !remembered
}
