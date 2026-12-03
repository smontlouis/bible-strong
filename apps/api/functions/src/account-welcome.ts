// Note: Auth triggers stay on v1, v2 needs Identity Platform (as in users.ts).
import * as functions from 'firebase-functions/v1'
import { onSchedule } from 'firebase-functions/v2/scheduler'

import { renderAccountWelcome } from './email/accountMail'
import { BREVO_SECRET, MAIL_SENDER, MailRejected, sendMail } from './email/brevo'
import { resolveLanguage } from './email/language'
import { eyebrow, list, paragraph, renderMail, title } from './email/layout'
import { DAILY_CAPS, QUOTA_COLLECTION, releaseMail, reserveMail } from './email/quota'
import { ACCOUNT_WELCOME_COLLECTION, MAIL_STATE_COLLECTION } from './premium-records'

const admin = require('firebase-admin')

/**
 * The welcome of a new account (ADR-0125). The account's creation queues it; a run every half
 * hour sends the ones queued an hour ago or more, once the app has written the account's settings
 * (its Bibles tell the language) and the reader has left the app's welcome screens.
 */

const HOUR = 60 * 60 * 1000
export const WELCOME_DELAY_MS = HOUR
/** A welcome still queued after two days (a run kept failing) is dropped. */
export const WELCOME_EXPIRY_MS = 48 * HOUR
export const MAX_ATTEMPTS = 3
export const BATCH_SIZE = 100

export const queueAccountWelcome = functions.auth.user().onCreate(async user => {
  if (!user.email) return
  await admin.firestore().collection(ACCOUNT_WELCOME_COLLECTION).doc(user.uid).set({
    uid: user.uid,
    createdAt: Date.now(),
    attempts: 0,
  })
})

type Outcome = 'sent' | 'skipped' | 'over quota' | 'failed'

/** Sends the welcomes that waited long enough; exported apart for the tests. */
export async function sendDueWelcomes(now = Date.now()): Promise<Record<Outcome, number>> {
  const db = admin.firestore()
  const counts: Record<Outcome, number> = { sent: 0, skipped: 0, 'over quota': 0, failed: 0 }
  const due = await db
    .collection(ACCOUNT_WELCOME_COLLECTION)
    .where('createdAt', '<=', now - WELCOME_DELAY_MS)
    .orderBy('createdAt')
    .limit(BATCH_SIZE)
    .get()

  for (const doc of due.docs) {
    const { uid, createdAt, attempts = 0 } = doc.data()
    const drop = async (outcome: Outcome) => {
      counts[outcome] += 1
      await doc.ref.delete()
    }
    if (now - createdAt > WELCOME_EXPIRY_MS || attempts >= MAX_ATTEMPTS) {
      await drop('skipped')
      continue
    }
    let user: { email?: string; displayName?: string } | undefined
    try {
      user = await admin.auth().getUser(uid)
    } catch {
      user = undefined
    }
    const state = (await db.collection(MAIL_STATE_COLLECTION).doc(uid).get()).data() ?? {}
    // Deleted meanwhile, no address, asked to stop, or already welcomed to Premium.
    if (!user?.email || state.optedOutAt || state.welcomeAt) {
      await drop('skipped')
      continue
    }
    // Past the day's cap the welcome is dropped: it is not worth sending days later.
    if (!(await reserveMail(db, 'account-welcome', now))) {
      await drop('over quota')
      continue
    }
    const userDoc = (await db.collection('users').doc(uid).get()).data()
    const language = resolveLanguage(undefined, userDoc, undefined)
    try {
      await sendMail({
        to: { email: user.email, name: user.displayName || undefined },
        mail: renderAccountWelcome({ language }),
        tags: ['account-welcome'],
      })
    } catch (error) {
      await releaseMail(db, 'account-welcome', now)
      if (error instanceof MailRejected) {
        console.error('sendAccountWelcomes: mail refused', uid, error)
        await drop('failed')
      } else {
        console.error('sendAccountWelcomes: send failed, retried next run', uid, error)
        counts.failed += 1
        await doc.ref.set({ attempts: attempts + 1 }, { merge: true })
      }
      continue
    }
    counts.sent += 1
    // The mail went: losing its record must not send it again.
    await Promise.allSettled([
      doc.ref.delete(),
      db.collection(MAIL_STATE_COLLECTION).doc(uid).set({ accountWelcomeAt: now }, { merge: true }),
    ])
  }
  return counts
}

export const sendAccountWelcomes = onSchedule(
  { schedule: 'every 30 minutes', secrets: [BREVO_SECRET], timeoutSeconds: 300, maxInstances: 1 },
  async () => {
    const counts = await sendDueWelcomes()
    if (Object.values(counts).some(Boolean)) console.log('sendAccountWelcomes', counts)
  }
)

// --- The month's report -----------------------------------------------------------------------

type DayCount = { day: string; sent: number; byKind: Record<string, number>; skipped: Record<string, number> }

/** The days of the month before `now` (UTC), read from the daily counts. */
export async function readLastMonth(now = Date.now()): Promise<{ month: string; days: DayCount[] }> {
  const date = new Date(now)
  const first = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - 1, 1))
  const month = first.toISOString().slice(0, 7)
  const snapshot = await admin
    .firestore()
    .collection(QUOTA_COLLECTION)
    .where(admin.firestore.FieldPath.documentId(), '>=', `${month}-01`)
    .where(admin.firestore.FieldPath.documentId(), '<=', `${month}-31`)
    .get()
  const days: DayCount[] = snapshot.docs.map((doc: { id: string; data: () => Partial<DayCount> }) => ({
    day: doc.id,
    sent: doc.data().sent ?? 0,
    byKind: doc.data().byKind ?? {},
    skipped: doc.data().skipped ?? {},
  }))
  return { month, days }
}

const total = (counts: Record<string, number>) => Object.values(counts).reduce((sum, n) => sum + n, 0)

/** The report, or null when no mail was skipped that month. */
export function renderQuotaReport({ month, days }: { month: string; days: DayCount[] }) {
  const over = days.filter(day => total(day.skipped) > 0)
  if (!over.length) return null
  const sent = days.reduce((sum, day) => sum + day.sent, 0)
  const skipped = days.reduce((sum, day) => sum + total(day.skipped), 0)
  const busiest = days.reduce((max, day) => (day.sent + total(day.skipped) > max.sent + total(max.skipped) ? day : max), days[0])
  const need = busiest.sent + total(busiest.skipped)
  const kinds = (counts: Record<string, number>) =>
    Object.entries(counts)
      .map(([kind, n]) => `${kind} ${n}`)
      .join(', ')
  return renderMail({
    language: 'fr',
    subject: `Mails Bible Strong : plafond Brevo dépassé en ${month}`,
    preheader: `${skipped} mails non envoyés sur ${over.length} jours.`,
    blocks: [
      eyebrow('Brevo'),
      title(`Plafond dépassé en ${month}`),
      paragraph(
        `${sent} mails envoyés et ${skipped} non envoyés, sur ${over.length} jour(s) au-dessus du plafond (${DAILY_CAPS['premium-welcome']} par jour, ${DAILY_CAPS['account-welcome']} pour les mails d’inscription).`
      ),
      paragraph(`Le jour le plus chargé, le ${busiest.day}, aurait demandé ${need} mails.`),
      list(over.map(day => `${day.day} : ${day.sent} envoyés, non envoyés : ${kinds(day.skipped)}`)),
      paragraph('Une offre Brevo plus large lèverait la limite de 300 mails par jour.'),
    ],
    footer: { line: 'Rapport mensuel de reportMailQuota (ADR-0125)', links: [] },
  })
}

export const reportMailQuota = onSchedule(
  { schedule: '0 8 1 * *', timeZone: 'Europe/Paris', secrets: [BREVO_SECRET], maxInstances: 1 },
  async () => {
    const report = renderQuotaReport(await readLastMonth())
    if (!report) return
    try {
      await sendMail({ to: { email: MAIL_SENDER.email }, mail: report, tags: ['quota-report'] })
    } catch (error) {
      console.error('reportMailQuota: report not sent', error)
    }
  }
)
