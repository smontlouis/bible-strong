// Collections of the mails to readers (ADR-0124, ADR-0125). Only the Admin SDK reads and writes them: the
// Firestore rules open none of them. Each record carries the account's uid, and deleting the
// account deletes them (users.ts).

/** One document per RevenueCat event handled, keyed by the event's id. */
export const EVENTS_COLLECTION = 'revenuecat_events'
/** One document per account: when it was welcomed, asked, or asked to stop. */
export const MAIL_STATE_COLLECTION = 'premium_mail'
/** One document per question sent, keyed by the random id of its links. */
export const FEEDBACK_COLLECTION = 'premium_feedback'
/** One document per new account waiting for its welcome, keyed by the uid. */
export const ACCOUNT_WELCOME_COLLECTION = 'account_welcome'
