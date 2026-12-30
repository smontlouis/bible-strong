import atomWithAsyncStorage from '~helpers/atomWithAsyncStorage'

import type { PremiumStatus } from './premiumStatus'

/** The Premium this device last knew of, and its end (null: none). */
export const heldPremiumAtom = atomWithAsyncStorage<{
  userId: string
  until: string | null
} | null>('heldPremium', null)

/**
 * For what is already on this device: without an answer from RevenueCat, on a plane say, the last
 * one holds until its end. The services never go by it.
 */
export const isPremiumHere = (
  status: PremiumStatus,
  held: { userId: string; until: string | null } | null,
  userId: string | null,
  now = Date.now()
) =>
  status.kind === 'active' ||
  (status.kind === 'unknown' &&
    !!held &&
    held.userId === userId &&
    (held.until === null || Date.parse(held.until) > now))
