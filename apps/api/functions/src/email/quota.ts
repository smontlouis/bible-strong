// The mails of a day, counted against Brevo's daily allowance (ADR-0125). Each send first takes a
// place in the day's count; when its kind's cap is reached, the mail is not sent and is counted as
// skipped instead. `reportMailQuota` reads the month's counts to tell whether a larger Brevo plan
// is needed.

export const QUOTA_COLLECTION = 'mail_quota'

export type MailKind = 'account-welcome' | 'premium-welcome' | 'premium-cancellation'

/**
 * Brevo's free plan sends 300 mails a day, the studio's own campaigns and tests included. The
 * welcome of a new account stops first, so that the Premium mails keep their place; the last ten
 * are left to what is sent from Brevo by hand.
 */
export const DAILY_CAPS: Record<MailKind, number> = {
  'account-welcome': 250,
  'premium-welcome': 290,
  'premium-cancellation': 290,
}

/** The day a mail is counted in: Brevo counts its daily allowance in UTC. */
export const mailDay = (ms: number) => new Date(ms).toISOString().slice(0, 10)

type QuotaDoc = { sent?: number; byKind?: Record<string, number>; skipped?: Record<string, number> }

type Ref = { get: () => Promise<{ exists: boolean; data: () => QuotaDoc | undefined }> }
type Transaction = {
  get: (ref: Ref) => Promise<{ exists: boolean; data: () => QuotaDoc | undefined }>
  set: (ref: Ref, data: QuotaDoc, options?: { merge: boolean }) => unknown
}
type Db = {
  collection: (name: string) => { doc: (id: string) => Ref }
  runTransaction: <T>(fn: (transaction: Transaction) => Promise<T>) => Promise<T>
}

/** Takes a place for one mail of `kind` today; false when the day's cap for it is reached. */
export async function reserveMail(db: Db, kind: MailKind, now = Date.now()): Promise<boolean> {
  const ref = db.collection(QUOTA_COLLECTION).doc(mailDay(now))
  return db.runTransaction(async transaction => {
    const data = (await transaction.get(ref)).data() ?? {}
    const sent = data.sent ?? 0
    if (sent >= DAILY_CAPS[kind]) {
      const skipped = { ...(data.skipped ?? {}) }
      skipped[kind] = (skipped[kind] ?? 0) + 1
      transaction.set(ref, { skipped }, { merge: true })
      return false
    }
    const byKind = { ...(data.byKind ?? {}) }
    byKind[kind] = (byKind[kind] ?? 0) + 1
    transaction.set(ref, { sent: sent + 1, byKind }, { merge: true })
    return true
  })
}

/** Gives back the place of a mail that did not go, so that its retry is not counted twice. */
export async function releaseMail(db: Db, kind: MailKind, now = Date.now()): Promise<void> {
  const ref = db.collection(QUOTA_COLLECTION).doc(mailDay(now))
  await db.runTransaction(async transaction => {
    const data = (await transaction.get(ref)).data() ?? {}
    const byKind = { ...(data.byKind ?? {}) }
    byKind[kind] = Math.max(0, (byKind[kind] ?? 0) - 1)
    transaction.set(ref, { sent: Math.max(0, (data.sent ?? 0) - 1), byKind }, { merge: true })
  })
}
