import { atom, getDefaultStore } from 'jotai'
import { trackAnalyticsEvent } from '~helpers/analytics'
import type { AssistantSource } from '~helpers/analyticsCore'
import type { ReadingContext } from './conversations'

/**
 * A page asks Strobi to open on a new conversation pinned to what it shows: a question at the end
 * of a verse meditation (2026-11-26), a follow-up of a verse sheet (2026-11-28). The launcher at
 * the root of the app, which holds the session, takes the request and opens its sheet (native) or
 * its window (web).
 */
export type AssistantLaunch = {
  context: ReadingContext
  title: string
  /** A question sent at once, as if the reader had typed it (a verse sheet's follow-up). */
  question?: string
  requestedAt: number
}

export const assistantLaunchAtom = atom<AssistantLaunch | null>(null)

export const requestAssistantConversation = (
  context: ReadingContext,
  title: string,
  question?: string
) => {
  void trackAnalyticsEvent('assistant_opened', {
    source: (question ? `${context.kind}_follow_up` : context.kind) as AssistantSource,
  })
  getDefaultStore().set(assistantLaunchAtom, {
    context,
    title,
    ...(question ? { question } : {}),
    requestedAt: Date.now(),
  })
}

/** A request older than this is dropped: the reader has moved on. */
export const LAUNCH_TTL_MS = 10_000

/**
 * What the launcher does with a request: drops it when the reader has moved on, offers a visitor
 * to sign in (Strobi's page or window says how), otherwise starts the conversation.
 */
export const launchOutcome = (
  request: Pick<AssistantLaunch, 'requestedAt'>,
  { now, signedIn }: { now: number; signedIn: boolean }
): 'expired' | 'sign-in' | 'start' =>
  now - request.requestedAt > LAUNCH_TTL_MS ? 'expired' : signedIn ? 'start' : 'sign-in'
