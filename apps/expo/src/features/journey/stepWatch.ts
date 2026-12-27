/**
 * Which steps of « Mon parcours » to announce: the levels each family reached, compared with the
 * last ones this device saw for the reader. Only a rise that follows something done on this device
 * is announced; what arrives from the account (sync, sign-in, a backup restored, an import) only
 * moves the reference, without a word.
 */
import type { ReachedStep } from './stepAnnouncements'
import type { StepFamily, StepFamilyId } from './steps'

/** The index of the level each family reached, 0 for Bronze I; a family with none is left out. */
export type StepLevels = Partial<Record<StepFamilyId, number>>

export const levelsOf = (families: StepFamily[]): StepLevels =>
  Object.fromEntries(
    families.filter(item => item.reached.length > 0).map(item => [item.id, item.reached.length - 1])
  )

/**
 * The levels to announce, and the reference to keep. Without a reference (the first time for this
 * reader on this device) or after a reset (sign-in, restore, import, journal emptied), nothing is
 * announced and the reference becomes what is reached now. Otherwise each level above the
 * reference is announced, in families something done here touched; the reference never goes down,
 * so a level lost and reached again is not announced twice.
 */
export const stepsToAnnounce = ({
  reference,
  current,
  touched,
  reset,
}: {
  reference: StepLevels | undefined
  current: StepLevels
  touched: ReadonlySet<StepFamilyId>
  reset: boolean
}): { announce: ReachedStep[]; next: StepLevels } => {
  if (!reference || reset) return { announce: [], next: current }
  const announce: ReachedStep[] = []
  const next: StepLevels = { ...reference }
  ;(Object.keys(current) as StepFamilyId[]).forEach(family => {
    const now = current[family] ?? -1
    const before = reference[family] ?? -1
    if (now <= before) return
    next[family] = now
    if (!touched.has(family)) return
    for (let level = before + 1; level <= now; level++) announce.push({ family, level })
  })
  return { announce, next }
}

/** An action of the store, as the middleware sees it. */
type StoreAction = { type: string; payload?: unknown }

// The actions by their type, so that this file stays apart from the store's modules.
const RECORD_ACTIVITY = 'activity/recordActivity'
const RECORD_ELSEWHERE = 'activity/recordElsewhere'
const RECORD_FIRST_DATE = 'activity/recordFirstDate'
const CLEAR_JOURNAL = 'activity/clearActivityJournal'
const COLLECT_CARD = 'cards/collectCard'
const ADD_HIGHLIGHT = 'user/ADD_HIGHLIGHT'
const ADD_NOTE = 'user/ADD_NOTE'
const CREATE_STUDY = 'user/CREATE_STUDY'
const UPDATE_STUDY = 'user/UPDATE_STUDY'
/** A sign-in, a sign-out, a backup restored or a file imported: the data is someone else's now. */
const RESETS = ['user/onUserLoginSuccess', 'user/onUserLogout', 'user/importData', CLEAR_JOURNAL]

/** The families an action done on this device can raise; `reset` for one that replaces the data. */
export const familiesRaisedBy = (action: StoreAction): StepFamilyId[] | 'reset' | undefined => {
  const payload = action.payload as { kind?: string; field?: string } | undefined
  switch (action.type) {
    case RECORD_ACTIVITY:
      // Every day held counts for Persévérer; a chapter for Lire; a meditation for Méditer.
      return payload?.kind === 'read' || payload?.kind === 'audio'
        ? ['read', 'persevere']
        : payload?.kind === 'meditation'
          ? ['meditate', 'persevere']
          : ['persevere']
    case RECORD_ELSEWHERE:
      return ['read', 'persevere']
    case RECORD_FIRST_DATE:
      // A Strong entry opened; a level the journal keeps raises nothing.
      return payload?.field === 'words' ? ['deepen'] : undefined
    case ADD_HIGHLIGHT:
      return ['keep']
    case ADD_NOTE:
      return ['annotate']
    case CREATE_STUDY:
      return ['build']
    case UPDATE_STUDY:
      // Studies are created by their first update, the one that carries their creation date.
      return (action.payload as { created_at?: number } | undefined)?.created_at
        ? ['build']
        : undefined
    case COLLECT_CARD:
      return ['meet']
  }
  return RESETS.includes(action.type) ? 'reset' : undefined
}

/** What was done on this device since the last comparison. */
let touched = new Set<StepFamilyId>()
let reset = false

export const noteStepAction = (action: StoreAction) => {
  const raised = familiesRaisedBy(action)
  if (raised === 'reset') {
    reset = true
    touched = new Set()
  } else raised?.forEach(family => touched.add(family))
}

/** Takes what was noted since the last comparison, and starts afresh. */
export const takeStepActions = () => {
  const taken = { touched, reset }
  touched = new Set()
  reset = false
  return taken
}
