import { randomBytes, timingSafeEqual } from 'crypto'
import { onRequest } from 'firebase-functions/v2/https'

import { BREVO_SECRET, MailRejected, sendMail } from './email/brevo'
import { CANCELLATION_REASONS, type CancellationReason, type Store } from './email/copy'
import { resolveLanguage } from './email/language'
import { releaseMail, reserveMail, type MailKind } from './email/quota'
import { FEEDBACK_PAGE, renderCancellation, renderWelcome } from './email/premiumMails'
import { EVENTS_COLLECTION, FEEDBACK_COLLECTION, MAIL_STATE_COLLECTION } from './premium-records'

const admin = require('firebase-admin')

/**
 * The mails of a Premium subscription's life (ADR-0124). RevenueCat posts each event of a
 * subscription to `revenuecatEvents`; the function writes to the reader when a trial or a paid
 * period starts, and asks why when the reader stops it. The answer comes back from a page of the
 * site through `premiumFeedback`.
 */

/**
 * Value RevenueCat sends in the Authorization header (`firebase functions:secrets:set`). It must not
 * start with « Bearer »: Google's front end then checks it as a Google identity token and answers
 * 401 before the function runs. It is « Token <random> ».
 */
export const WEBHOOK_SECRET = 'REVENUECAT_WEBHOOK_AUTH'


const DAY = 24 * 60 * 60 * 1000
/** A reader who subscribes again within half a year is not welcomed twice. */
export const WELCOME_GAP_MS = 180 * DAY
/** At most one question about a cancellation in three months. */
export const CANCELLATION_GAP_MS = 90 * DAY

// The site, and its development servers (`yarn dev` and .claude/launch.json).
export const FEEDBACK_ORIGINS = ['https://bible-strong.app', 'http://localhost:3000', 'http://localhost:3210']
export const MAX_COMMENT_LENGTH = 2000

type RevenueCatEvent = {
  id?: string
  type?: string
  app_user_id?: string
  original_app_user_id?: string
  aliases?: string[]
  environment?: string
  store?: string
  period_type?: string
  cancel_reason?: string
  expiration_at_ms?: number
  country_code?: string
  subscriber_attributes?: Record<string, { value?: unknown }>
}

export type Decision =
  | { kind: 'welcome'; trial: boolean }
  | { kind: 'cancellation'; trial: boolean }
  | { kind: 'ignore'; why: string }

const isAnonymous = (id: string | undefined) => !id || id.startsWith('$RCAnonymousID')

/** The Firebase uid of the event's customer: its id, or an alias when it bought before signing in. */
export const accountUid = (event: RevenueCatEvent): string | null =>
  [event.app_user_id, event.original_app_user_id, ...(event.aliases ?? [])].find(id => !isAnonymous(id)) ?? null

/** What an event calls for, before looking at the account. */
export const decide = (event: RevenueCatEvent): Decision => {
  if (event.type === 'TEST') return { kind: 'ignore', why: 'test event' }
  if (event.environment !== 'PRODUCTION') return { kind: 'ignore', why: 'not production' }
  // Premium offered by hand (donors, support) is a promotional entitlement: no mail for it.
  if (event.store === 'PROMOTIONAL' || event.period_type === 'PROMOTIONAL') return { kind: 'ignore', why: 'promotional' }
  if (!accountUid(event)) return { kind: 'ignore', why: 'anonymous customer' }
  const trial = event.period_type === 'TRIAL'
  if (event.type === 'INITIAL_PURCHASE') return { kind: 'welcome', trial }
  if (event.type === 'CANCELLATION') {
    // Only the reader stopping it: not a failed payment, a refund or a price change.
    if (event.cancel_reason !== 'UNSUBSCRIBE') return { kind: 'ignore', why: `cancel reason ${event.cancel_reason}` }
    return { kind: 'cancellation', trial }
  }
  return { kind: 'ignore', why: `event ${event.type}` }
}

export const storeOf = (store: string | undefined): Store => {
  if (store === 'APP_STORE' || store === 'MAC_APP_STORE') return 'app-store'
  if (store === 'PLAY_STORE') return 'play-store'
  if (store === 'RC_BILLING' || store === 'STRIPE' || store === 'PADDLE') return 'web'
  return 'other'
}

const sameSecret = (given: string | undefined, expected: string | undefined) => {
  if (!given || !expected) return false
  const a = Buffer.from(given)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

const isAlreadyExists = (error: unknown) => {
  const code = (error as { code?: unknown })?.code
  return code === 6 || code === 'already-exists' || code === 'ALREADY_EXISTS'
}

export const revenuecatEvents = onRequest(
  { secrets: [WEBHOOK_SECRET, BREVO_SECRET], invoker: 'public', maxInstances: 5, timeoutSeconds: 60 },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'method_not_allowed' })
      return
    }
    if (!sameSecret(req.headers.authorization, process.env[WEBHOOK_SECRET])) {
      res.status(401).json({ error: 'unauthorized' })
      return
    }
    const event: RevenueCatEvent = req.body?.event ?? {}
    const decision = decide(event)
    if (decision.kind === 'ignore' || !event.id) {
      res.status(200).json({ ignored: decision.kind === 'ignore' ? decision.why : 'no event id' })
      return
    }

    const db = admin.firestore()
    const uid = accountUid(event) as string
    const eventRef = db.collection(EVENTS_COLLECTION).doc(event.id)
    try {
      await eventRef.create({ type: event.type, uid, receivedAt: Date.now() })
    } catch (error) {
      if (isAlreadyExists(error)) {
        res.status(200).json({ ignored: 'already handled' })
        return
      }
      throw error
    }

    let feedbackRef: { delete: () => Promise<unknown> } | null = null
    let sent = false
    let reserved: MailKind | null = null
    try {
      let user: { email?: string; displayName?: string } | undefined
      try {
        user = await admin.auth().getUser(uid)
      } catch {
        user = undefined
      }
      if (!user?.email) {
        await eventRef.set({ outcome: 'no email' }, { merge: true })
        res.status(200).json({ ignored: 'no email' })
        return
      }

      const stateRef = db.collection(MAIL_STATE_COLLECTION).doc(uid)
      const state = (await stateRef.get()).data() ?? {}
      const now = Date.now()
      if (decision.kind === 'welcome' && state.welcomeAt && now - state.welcomeAt < WELCOME_GAP_MS) {
        await eventRef.set({ outcome: 'welcomed recently' }, { merge: true })
        res.status(200).json({ ignored: 'welcomed recently' })
        return
      }
      if (decision.kind === 'cancellation') {
        if (state.optedOutAt) {
          await eventRef.set({ outcome: 'opted out' }, { merge: true })
          res.status(200).json({ ignored: 'opted out' })
          return
        }
        if (state.cancellationAt && now - state.cancellationAt < CANCELLATION_GAP_MS) {
          await eventRef.set({ outcome: 'asked recently' }, { merge: true })
          res.status(200).json({ ignored: 'asked recently' })
          return
        }
      }

      // Brevo's daily allowance (ADR-0125): past the cap, the mail is skipped, not retried.
      const kind: MailKind = decision.kind === 'welcome' ? 'premium-welcome' : 'premium-cancellation'
      if (!(await reserveMail(db, kind, now))) {
        await eventRef.set({ outcome: 'over daily quota' }, { merge: true })
        res.status(200).json({ ignored: 'over daily quota' })
        return
      }
      reserved = kind

      const userDoc = (await db.collection('users').doc(uid).get()).data()
      const language = resolveLanguage(event.subscriber_attributes?.language?.value, userDoc, event.country_code)
      const endsAt = typeof event.expiration_at_ms === 'number' ? event.expiration_at_ms : null

      let mail
      if (decision.kind === 'welcome') {
        mail = renderWelcome({ language, trialEndsAt: decision.trial ? endsAt : null, store: storeOf(event.store) })
      } else {
        const feedbackId = randomBytes(16).toString('base64url')
        const ref = db.collection(FEEDBACK_COLLECTION).doc(feedbackId)
        await ref.create({
          uid,
          language,
          trial: decision.trial,
          store: event.store ?? null,
          eventId: event.id,
          createdAt: now,
          reason: null,
          comment: null,
        })
        feedbackRef = ref
        mail = renderCancellation({
          language,
          trial: decision.trial,
          endsAt: endsAt ?? now,
          feedbackUrl: `${FEEDBACK_PAGE(language)}?id=${feedbackId}`,
        })
      }

      const messageId = await sendMail({
        to: { email: user.email, name: user.displayName || undefined },
        mail,
        tags: [`premium-${decision.kind}`, decision.trial ? 'trial' : 'paid'],
      })
      sent = true
      await stateRef.set(decision.kind === 'welcome' ? { welcomeAt: now } : { cancellationAt: now }, { merge: true })
      await eventRef.set({ outcome: 'sent', mail: decision.kind, language, messageId: messageId ?? null }, { merge: true })
      res.status(200).json({ sent: decision.kind })
    } catch (error) {
      if (sent) {
        // The mail went: a retry would send it twice. Only the bookkeeping after it failed.
        console.error('revenuecatEvents: mail sent, record failed', event.id, error)
        res.status(200).json({ sent: decision.kind })
        return
      }
      if (error instanceof MailRejected) {
        console.error('revenuecatEvents: mail refused', event.id, error)
        await eventRef.set({ outcome: 'refused' }, { merge: true })
        res.status(200).json({ ignored: 'mail refused' })
        return
      }
      // Let RevenueCat retry: forget the event, its place in the day's count and the question
      // that was not sent.
      console.error('revenuecatEvents failed', event.id, error)
      await Promise.allSettled([
        eventRef.delete(),
        feedbackRef?.delete(),
        reserved ? releaseMail(db, reserved) : undefined,
      ])
      res.status(500).json({ error: 'failed' })
    }
  }
)

const FEEDBACK_ID = /^[A-Za-z0-9_-]{22}$/

/**
 * The feedback page of the site posts here: `{ id }` reads the question, `reason` and `comment`
 * record an answer (the last one wins), `unsubscribe` stops the questions. Only POST writes, so a
 * link scanner that opens the mail's links records nothing.
 */
export const premiumFeedback = onRequest(
  { cors: FEEDBACK_ORIGINS, invoker: 'public', maxInstances: 5 },
  async (req, res) => {
    res.set('Cache-Control', 'no-store')
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'method_not_allowed' })
      return
    }
    const body = (typeof req.body === 'object' && req.body) || {}
    const id = typeof body.id === 'string' ? body.id : ''
    if (!FEEDBACK_ID.test(id)) {
      res.status(400).json({ error: 'invalid_id' })
      return
    }
    const reason = body.reason
    if (reason !== undefined && !CANCELLATION_REASONS.includes(reason as CancellationReason)) {
      res.status(400).json({ error: 'invalid_reason' })
      return
    }
    if (body.comment !== undefined && typeof body.comment !== 'string') {
      res.status(400).json({ error: 'invalid_comment' })
      return
    }
    const comment = typeof body.comment === 'string' ? body.comment.trim().slice(0, MAX_COMMENT_LENGTH) : undefined

    const db = admin.firestore()
    const ref = db.collection(FEEDBACK_COLLECTION).doc(id)
    const snapshot = await ref.get()
    if (!snapshot.exists) {
      res.status(404).json({ error: 'not_found' })
      return
    }
    const question = snapshot.data()
    const now = Date.now()
    const update: Record<string, unknown> = {}
    if (reason !== undefined) update.reason = reason
    if (comment !== undefined) update.comment = comment || null
    if (Object.keys(update).length) {
      update.answeredAt = now
      await ref.set(update, { merge: true })
    }
    if (body.unsubscribe === true) {
      await db.collection(MAIL_STATE_COLLECTION).doc(question.uid).set({ optedOutAt: now }, { merge: true })
      await ref.set({ unsubscribedAt: now }, { merge: true })
    }
    res.json({
      trial: !!question.trial,
      reason: (update.reason as string | undefined) ?? question.reason ?? null,
      comment: (update.comment as string | null | undefined) ?? question.comment ?? null,
      unsubscribed: body.unsubscribe === true || !!question.unsubscribedAt,
    })
  }
)
