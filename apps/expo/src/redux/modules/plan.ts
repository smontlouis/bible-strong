import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit'
import { OngoingPlan, OnlinePlan, Plan, Section, Status } from '~common/types'
import type { QueryDocumentSnapshot } from '@react-native-firebase/firestore'
import {
  firebaseDb,
  increment,
  collection,
  doc,
  getDoc,
  getDocs,
  updateDoc,
} from '~helpers/firebase'
import { RootState } from './reducer'
import { importData, receiveLiveUpdates, USER_LOGOUT } from './user'
import { markReadingSliceAsRead, setEntitySliceRead } from '~features/plans/planProgress'
import { getEditorialKind, isCivilDate } from '~features/plans/readingCalendar'
import { isCustomPlanId } from '~features/plans/customPlan/customPlanId'

type ImageModel = { [key: string]: string }

type EntitySliceLocation = { planId: string; readingSliceId: string; entitySliceId: string }

interface PlanModel {
  onlineStatus: Status
  myPlans: Plan[]
  onlinePlans: OnlinePlan[]
  ongoingPlans: OngoingPlan[]
  images: ImageModel
}

const initialState: PlanModel = {
  onlineStatus: 'Idle',
  myPlans: [],
  onlinePlans: [],
  ongoingPlans: [],
  images: {},
}

const docsArr = async (collectionName: string) => {
  const snapshot = await getDocs(collection(firebaseDb, collectionName))

  return snapshot.docs.map((x: QueryDocumentSnapshot) => x.data())
}

// The catalog changes rarely and each read loads the whole collection: a screen that shows it
// reuses a catalog read in the last hours, or one still loading. A refresh or a retry reads it.
export const PLAN_CATALOG_MAX_AGE_MS = 6 * 60 * 60 * 1000
let planCatalogReadAt: number | undefined

export const fetchPlans = createAsyncThunk(
  'plan/fetchPlans',
  async (_options: { reuseRecent?: boolean } | void) => {
    const results = (await docsArr('plans')) as OnlinePlan[]
    planCatalogReadAt = Date.now()
    return results
  },
  {
    condition: (options, { getState }) => {
      if (!options?.reuseRecent) return true
      const { onlineStatus, onlinePlans } = (getState() as RootState).plan
      if (onlineStatus === 'Pending') return false
      return !(
        onlineStatus === 'Resolved' &&
        onlinePlans.length > 0 &&
        planCatalogReadAt !== undefined &&
        Date.now() - planCatalogReadAt < PLAN_CATALOG_MAX_AGE_MS
      )
    },
  }
)

export const fetchPlan = createAsyncThunk(
  'plan/fetchPlan',
  async (
    { id, update = false }: { id: string; update?: boolean; enroll?: boolean },
    { getState }
  ) => {
    if (isCustomPlanId(id)) {
      // A plan the reader built is not in the catalog: it is rebuilt from its synced recipe.
      const recipe = (getState() as RootState).plan.ongoingPlans.find(
        item => item.id === id
      )?.custom
      if (!recipe) throw new Error('Reading content is unavailable')
      const { buildCustomPlan } = await import('~features/plans/customPlan/customPlan')
      return buildCustomPlan(id, recipe)
    }
    const planRef = doc(firebaseDb, 'plans', id)

    const planSnapshot = await getDoc(planRef)
    const plan = planSnapshot.data() as OnlinePlan
    if (!plan) throw new Error('Reading content is unavailable')

    if (update) {
      await updateDoc(planRef, { downloads: increment })
    }

    const snapshot = await getDocs(collection(firebaseDb, 'plans', id, 'plan-sections'))
    // An empty offline Firestore cache is not evidence that a collection has no readings.
    if (snapshot.empty && snapshot.metadata.fromCache) {
      throw new Error('Reading content is not available offline')
    }
    const sections = snapshot.docs.map((x: QueryDocumentSnapshot) => x.data()) as Section[]

    return { ...plan, sections }
  }
)

// Runs at each launch: it reads only the followed plans, one read each, instead of the whole
// catalog. The screens that show the catalog read it themselves.
const readOnlineLastUpdate = async (planId: string) => {
  try {
    const snapshot = await getDoc(doc(firebaseDb, 'plans', planId))
    return (snapshot.data() as OnlinePlan | undefined)?.lastUpdate
  } catch {
    // Unknown: the plan is downloaded again, as when the catalog could not be read.
    return undefined
  }
}

/**
 * The plans built on this device by an app older than their recipe, which left out what it did
 * not know (ADR-0126): this app may read the recipe whole.
 */
const readOutdatedCustomPlans = async (plans: readonly Plan[]) => {
  const outdated = plans.filter(
    ({ id, custom, builtWith = 1 }) => isCustomPlanId(id) && custom && builtWith < custom.generator
  )
  if (!outdated.length) return []
  const { CUSTOM_PLAN_GENERATOR } = await import('~features/plans/customPlan/customPlan')
  return outdated.filter(({ builtWith = 1 }) => builtWith < CUSTOM_PLAN_GENERATOR)
}

export const updatePlans = createAsyncThunk(
  'plan/updatesPlans',
  async (arg, { dispatch, getState }) => {
    const outdated = await readOutdatedCustomPlans((getState() as RootState).plan.myPlans)
    await Promise.all(outdated.map(({ id }) => dispatch(fetchPlan({ id }))))

    // A plan the reader built has no catalog entry to compare with.
    const myPlans: Plan[] = (getState() as RootState).plan.myPlans.filter(
      myPlan => !isCustomPlanId(myPlan.id)
    )

    if (!myPlans.length) {
      return
    }

    const onlineLastUpdates = await Promise.all(
      myPlans.map(myPlan => readOnlineLastUpdate(myPlan.id))
    )

    const planIdsNeedsUpdate = myPlans
      .filter((myPlan, index) => {
        const myPlanLastUpdate = myPlan.lastUpdate
        const onlinePlanLastUpdate = onlineLastUpdates[index]

        if (myPlanLastUpdate && onlinePlanLastUpdate) {
          if (myPlanLastUpdate < onlinePlanLastUpdate) {
            return true
          }
          return false
        }

        return true
      })
      .map(f => f.id)

    await Promise.all(
      planIdsNeedsUpdate.map(async planIdNeedsUpdate => {
        return dispatch(fetchPlan({ id: planIdNeedsUpdate }))
      })
    )
  }
)

const planSlice = createSlice({
  name: 'plan',
  initialState,
  reducers: {
    startPlan(state, action: PayloadAction<{ planId: string; startDate: string }>) {
      const { planId, startDate } = action.payload
      const plan = state.myPlans.find(item => item.id === planId)
      if (!plan || getEditorialKind(plan) !== 'reading-plan' || !isCivilDate(startDate)) return
      const existing = state.ongoingPlans.find(item => item.id === planId)
      if (existing) {
        existing.startDate = startDate
        if (existing.status !== 'Completed') existing.status = 'Progress'
      } else {
        state.ongoingPlans.push({ id: planId, status: 'Progress', readingSlices: {}, startDate })
      }
    },
    /** A plan the reader built, followed from its first day. */
    addCustomPlan(
      state,
      action: PayloadAction<{
        plan: Plan
        startDate: string
        readingWeekdays?: number[]
      }>
    ) {
      const { plan, startDate, readingWeekdays } = action.payload
      if (!plan.custom || !isCustomPlanId(plan.id) || !isCivilDate(startDate)) return
      state.myPlans = [...state.myPlans.filter(item => item.id !== plan.id), plan]
      state.ongoingPlans = [
        ...state.ongoingPlans.filter(item => item.id !== plan.id),
        {
          id: plan.id,
          status: 'Progress',
          readingSlices: {},
          startDate,
          ...(readingWeekdays?.length ? { readingWeekdays } : {}),
          custom: plan.custom,
        },
      ]
    },
    setPlanReminder(state, action: PayloadAction<{ planId: string; time: string | null }>) {
      const plan = state.ongoingPlans.find(item => item.id === action.payload.planId)
      const { time } = action.payload
      if (!plan || (time !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))) return
      if (time === null) delete plan.reminderTime
      else plan.reminderTime = time
    },
    cacheImage(state, action: PayloadAction<{ id: string; value: string }>) {
      state.images[action.payload.id] = action.payload.value
    },
    removePlan(state, action: PayloadAction<string>) {
      const planToResetIndex = state.ongoingPlans.findIndex(plan => plan.id === action.payload)

      if (planToResetIndex !== -1) {
        state.ongoingPlans.splice(planToResetIndex, 1)
      }

      const planToDeleteIndex = state.myPlans.findIndex(plan => plan.id === action.payload)

      if (planToDeleteIndex !== -1) {
        state.myPlans.splice(planToDeleteIndex, 1)
      }
    },
    resetPlan(state, action: PayloadAction<string>) {
      const planToDeleteIndex = state.ongoingPlans.findIndex(plan => plan.id === action.payload)

      if (planToDeleteIndex === -1) return
      const { id, startDate, readingWeekdays, custom } = state.ongoingPlans[planToDeleteIndex]
      // A plan the reader built lives in its participation: it keeps its recipe and calendar.
      if (custom)
        state.ongoingPlans[planToDeleteIndex] = {
          id,
          status: 'Progress',
          readingSlices: {},
          ...(startDate ? { startDate } : {}),
          ...(readingWeekdays ? { readingWeekdays } : {}),
          custom,
        }
      else state.ongoingPlans.splice(planToDeleteIndex, 1)
    },
    addPlan(state, action: PayloadAction<Plan>) {
      if (!state.myPlans.some(plan => plan.id === action.payload.id))
        state.myPlans.push(action.payload)
    },
    markAsRead(state, action: PayloadAction<{ readingSliceId: string; planId: string }>) {
      const { readingSliceId, planId } = action.payload
      const plan = state.myPlans.find(p => p.id === planId)
      state.ongoingPlans = markReadingSliceAsRead({
        ongoingPlans: state.ongoingPlans,
        plan,
        planId,
        readingSliceId,
      })
    },
    markEntitySliceAsRead(state, action: PayloadAction<EntitySliceLocation>) {
      const plan = state.myPlans.find(p => p.id === action.payload.planId)
      state.ongoingPlans = setEntitySliceRead({
        ongoingPlans: state.ongoingPlans,
        plan,
        ...action.payload,
        read: true,
      })
    },
    markEntitySliceAsUnread(state, action: PayloadAction<EntitySliceLocation>) {
      const plan = state.myPlans.find(p => p.id === action.payload.planId)
      state.ongoingPlans = setEntitySliceRead({
        ongoingPlans: state.ongoingPlans,
        plan,
        ...action.payload,
        read: false,
      })
    },
  },
  extraReducers: builder => {
    builder.addCase(fetchPlan.fulfilled, (state, action) => {
      let planAlreadyExistsIndex = state.myPlans.findIndex(
        myPlan => action.payload.id === myPlan.id
      )
      if (planAlreadyExistsIndex !== -1) {
        state.myPlans[planAlreadyExistsIndex] = action.payload
      } else {
        state.myPlans.push(action.payload)
      }

      const ongoingPlan = state.ongoingPlans.find(oP => oP.id === action.payload.id)

      if (!ongoingPlan && action.meta?.arg?.enroll === true) {
        state.ongoingPlans.push({
          id: action.payload.id,
          status: 'Idle',
          readingSlices: {},
        })
      }
    })
    builder.addCase(fetchPlans.pending, state => {
      state.onlineStatus = 'Pending'
    })
    builder.addCase(fetchPlans.rejected, state => {
      state.onlineStatus = 'Rejected'
    })
    builder.addCase(fetchPlans.fulfilled, (state, action: PayloadAction<OnlinePlan[]>) => {
      state.onlineStatus = 'Resolved'
      state.onlinePlans = action.payload
    })
    builder.addCase(receiveLiveUpdates, (state, action) => {
      const { plan } = action.payload.remoteUserData

      if (plan) {
        state.ongoingPlans = plan
      }
    })
    builder.addCase(importData, (state, action) => {
      const { plan } = action.payload

      if (plan) {
        state.ongoingPlans = plan
      }
    })
    builder.addCase(USER_LOGOUT, state => {
      state.ongoingPlans = initialState.ongoingPlans
      state.myPlans = initialState.myPlans
      state.onlinePlans = initialState.onlinePlans
    })
  },
})

export const {
  cacheImage,
  resetPlan,
  markAsRead,
  markEntitySliceAsRead,
  markEntitySliceAsUnread,
  removePlan,
  addPlan,
  addCustomPlan,
  startPlan,
  setPlanReminder,
} = planSlice.actions
export default planSlice.reducer
