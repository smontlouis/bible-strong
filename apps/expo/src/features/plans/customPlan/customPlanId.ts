/** The identifiers of the plans a reader builds: never one of the catalog's. */
export const CUSTOM_PLAN_PREFIX = 'custom-'

export const isCustomPlanId = (id: string) => id.startsWith(CUSTOM_PLAN_PREFIX)

export const newCustomPlanId = (now = Date.now(), random = Math.random()) =>
  `${CUSTOM_PLAN_PREFIX}${now.toString(36)}${Math.floor(random * 1e8).toString(36)}`
