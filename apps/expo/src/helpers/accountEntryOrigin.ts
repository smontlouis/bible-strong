/**
 * Where an account entry began, when a page wants to know it ended: Strobi's page for a visitor
 * marks it on each way in, and the authentication reads it once the account is known. It lives
 * for the launch only; a sign-in completed more than half an hour after the mark is not counted.
 */
export type AccountEntryOrigin = 'strobi'

const LIFETIME_MS = 30 * 60 * 1000

let mark: { origin: AccountEntryOrigin; at: number } | null = null

export const markAccountEntryOrigin = (origin: AccountEntryOrigin, now = Date.now()) => {
  mark = { origin, at: now }
}

/** The origin of the account entry that just completed, read once. */
export const takeAccountEntryOrigin = (now = Date.now()): AccountEntryOrigin | null => {
  const current = mark
  mark = null
  return current && now - current.at <= LIFETIME_MS ? current.origin : null
}
