import { versions } from '~helpers/bibleVersions'
import { getDefaultBibleVersion } from '~helpers/languageUtils'
import { resolveDefaultStrongBibleVersionId } from '~helpers/strongBiblePublications'
import { assistantLanguagePreferences } from './languagePreferences'
import { getLanguage } from '~i18n'
import { store } from '~redux/store'
import { fetch as expoFetch } from 'expo/fetch'
import { readStudyStream } from '@bible-strong/ai-contract/stream'
import {
  CLIENT_TOOL_RESULT_PATH,
  parseStudyQuota,
  type ClientToolResult,
  type StudyQuota,
  type StudyRequest,
  type StudyEvent,
} from '@bible-strong/ai-contract/contract'
import { getCurrentAuthUser } from '~helpers/firebaseAuthRuntime'
import { assistantAuthHeaders } from './assistantAuthHeaders'
import { recordAssistantQuota } from './assistantQuota'
import type { DictationConnection } from './dictationAdapter'
/** AbortSignal.any/timeout are missing from the native runtime: one portable deadline instead. */
export function withDeadline(signal: AbortSignal, milliseconds: number) {
  const controller = new AbortController()
  const abort = () => controller.abort()
  const timer = setTimeout(abort, milliseconds)
  if (signal.aborted) abort()
  else signal.addEventListener('abort', abort, { once: true })
  return {
    signal: controller.signal,
    clear: () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', abort)
    },
  }
}
export async function connectAssistantDictation(signal: AbortSignal): Promise<DictationConnection> {
  const base = process.env.EXPO_PUBLIC_AI_API_URL
  const user = getCurrentAuthUser()
  if (!base || !user) throw new Error('SIGN_IN_REQUIRED')
  const auth = await assistantAuthHeaders(user)
  const deadline = withDeadline(signal, 15000)
  const response = await expoFetch(`${base.replace(/\/$/, '')}/v1/study-assistant/dictation`, {
    method: 'POST',
    signal: deadline.signal,
    headers: auth,
  }).finally(deadline.clear)
  if (!response.ok)
    throw new Error(response.status === 429 ? 'DAILY_LIMIT' : 'DICTATION_UNAVAILABLE')
  const session = await response.json()
  const url = new URL(session.url)
  if (
    url.protocol !== 'wss:' ||
    url.origin !== 'wss://ai-gateway.vercel.sh' ||
    url.pathname !== '/v4/ai/transcription-model' ||
    typeof session.token !== 'string' ||
    !/^vcst_[A-Za-z0-9._-]+$/.test(session.token)
  )
    throw new Error('INVALID_DICTATION_SESSION')
  if (signal.aborted || getCurrentAuthUser()?.uid !== user.uid) throw new Error('INTERRUPTED')
  if (
    session.providerOptions != null &&
    (typeof session.providerOptions !== 'object' || Array.isArray(session.providerOptions))
  )
    throw new Error('INVALID_DICTATION_SESSION')
  return {
    socket: new WebSocket(url.href, [
      'ai-gateway-transcription.v1',
      `ai-gateway-auth.${session.token}`,
    ]),
    providerOptions: session.providerOptions,
  }
}
export function captureAssistantPreferences(readingBibleVersion?: string) {
  const settings = store.getState().user.bible.settings
  const defaultBibleVersion =
    settings.defaultBibleVersion && versions[settings.defaultBibleVersion]
      ? settings.defaultBibleVersion
      : getDefaultBibleVersion(getLanguage())
  return assistantLanguagePreferences(
    getLanguage(),
    defaultBibleVersion,
    readingBibleVersion,
    resolveDefaultStrongBibleVersionId(settings.defaultStrongBibleVersionId, defaultBibleVersion)
  )
}
/**
 * Whether this service counts questions and says so: its quota route has answered, or a refusal
 * carried a quota. Only then does a question declare the quota capability, which an older service
 * refuses as unknown; the app thus runs against either, whichever is deployed first.
 */
let quotaSupported = false

export async function askAssistant(
  input: StudyRequest,
  signal: AbortSignal,
  onEvent: (event: StudyEvent) => void
) {
  const preferences = {
    ...captureAssistantPreferences(input.readingBibleVersion || input.bibleVersion),
    ...(input.appLanguage ? { appLanguage: input.appLanguage } : {}),
    ...(input.defaultBibleVersion ? { defaultBibleVersion: input.defaultBibleVersion } : {}),
    ...(input.defaultStrongBibleVersion
      ? { defaultStrongBibleVersion: input.defaultStrongBibleVersion }
      : {}),
  }
  const base = process.env.EXPO_PUBLIC_AI_API_URL
  if (!base) throw new Error('AI_UNAVAILABLE')
  const user = getCurrentAuthUser()
  if (!user) throw new Error('SIGN_IN_REQUIRED')
  const auth = await assistantAuthHeaders(user)
  if (signal.aborted) throw new Error('INTERRUPTED')
  const post = (request: StudyRequest) =>
    expoFetch(`${base.replace(/\/$/, '')}/v1/study-assistant/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...auth,
      },
      body: JSON.stringify({
        ...request,
        ...preferences,
        ...(quotaSupported && !request.clientCapabilities?.includes('quota')
          ? { clientCapabilities: [...(request.clientCapabilities ?? []), 'quota'] }
          : {}),
      }),
      signal,
    })
  let response = await post(input)
  // A Worker older than Strobi's experiences (2026-11-30) refuses their kind of context before it
  // counts anything: the question goes again without it, its reading context saying the rest.
  if (response.status === 400 && input.activeContext?.kind === 'experience') {
    const { activeContext: _experience, ...withoutExperience } = input
    response = await post(withoutExperience)
  }
  if (!response.ok) {
    const refusal = await readRefusal(response)
    if (refusal.quota) {
      quotaSupported = true
      recordAssistantQuota(user.uid, refusal.quota)
    }
    if (response.status === 401) throw new Error('SIGN_IN_REQUIRED')
    if (response.status === 403)
      throw new Error(
        refusal.code === 'EMAIL_VERIFICATION_REQUIRED'
          ? 'EMAIL_VERIFICATION_REQUIRED'
          : 'BETA_ACCESS_REQUIRED'
      )
    if (response.status === 409) throw new Error('QUESTION_IN_PROGRESS')
    if (response.status === 429)
      throw new Error(refusal.code === 'FREE_PAUSED' ? 'FREE_PAUSED' : 'DAILY_LIMIT')
    throw new Error('AI_UNAVAILABLE')
  }
  if (!response.body) throw new Error('INCOMPLETE_STREAM')
  for await (const event of readStudyStream(response.body)) {
    if (event.type === 'quota') recordAssistantQuota(user.uid, event.quota)
    onEvent(event)
  }
}

/**
 * Hands the result of a tool the app ran to the answer that waits for it (ADR-0114 of the
 * service). A failure leaves the answer to go on without it once its wait ends.
 */
export async function sendClientToolResult(result: ClientToolResult) {
  const base = process.env.EXPO_PUBLIC_AI_API_URL
  const user = getCurrentAuthUser()
  if (!base || !user) throw new Error('SIGN_IN_REQUIRED')
  const auth = await assistantAuthHeaders(user)
  const response = await expoFetch(`${base.replace(/\/$/, '')}${CLIENT_TOOL_RESULT_PATH}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...auth },
    body: JSON.stringify(result),
  })
  if (!response.ok) throw new Error('CLIENT_TOOL_RESULT_REFUSED')
}

/** The code and quota a refusal carries in its JSON body; nothing when it carries none. */
async function readRefusal(response: Response): Promise<{ code?: string; quota?: StudyQuota }> {
  try {
    const body = await response.json()
    if (!body || typeof body !== 'object') return {}
    let quota: StudyQuota | undefined
    try {
      quota = body.quota === undefined ? undefined : parseStudyQuota(body.quota)
    } catch {
      quota = undefined
    }
    return { code: typeof body.code === 'string' ? body.code : undefined, quota }
  } catch {
    return {}
  }
}

/**
 * What the signed-in account may still ask today, read without spending a question, and kept
 * for the composer. Throws when the service cannot say.
 */
export async function fetchAssistantQuota(signal: AbortSignal): Promise<StudyQuota> {
  const base = process.env.EXPO_PUBLIC_AI_API_URL,
    user = getCurrentAuthUser()
  if (!base) throw new Error('AI_UNAVAILABLE')
  if (!user) throw new Error('SIGN_IN_REQUIRED')
  const auth = await assistantAuthHeaders(user)
  const deadline = withDeadline(signal, 15000)
  const response = await expoFetch(`${base.replace(/\/$/, '')}/v1/study-assistant/quota`, {
    method: 'POST',
    signal: deadline.signal,
    headers: auth,
  }).finally(deadline.clear)
  if (!response.ok) throw new Error('QUOTA_UNAVAILABLE')
  const quota = parseStudyQuota((await response.json())?.quota)
  quotaSupported = true
  if (getCurrentAuthUser()?.uid !== user.uid) throw new Error('INTERRUPTED')
  recordAssistantQuota(user.uid, quota)
  return quota
}

export async function compactAssistant(
  input: {
    summary: string
    history: import('@bible-strong/ai-contract/contract').HistoryMessage[]
  },
  signal: AbortSignal
): Promise<string> {
  const base = process.env.EXPO_PUBLIC_AI_API_URL,
    user = getCurrentAuthUser()
  if (!base) throw new Error('AI_UNAVAILABLE')
  if (!user) throw new Error('SIGN_IN_REQUIRED')
  const auth = await assistantAuthHeaders(user)
  const deadline = withDeadline(signal, 50000)
  const response = await expoFetch(`${base.replace(/\/$/, '')}/v1/study-assistant/compact`, {
    method: 'POST',
    signal: deadline.signal,
    headers: {
      'Content-Type': 'application/json',
      ...auth,
    },
    body: JSON.stringify(input),
  }).finally(deadline.clear)
  if (!response.ok) throw new Error(response.status === 429 ? 'DAILY_LIMIT' : 'COMPACTION_FAILED')
  const result = await response.json()
  if (
    result.version !== 'memory-2' ||
    typeof result.summary !== 'string' ||
    !result.summary.trim() ||
    result.summary.length > 3000
  )
    throw new Error('COMPACTION_FAILED')
  return result.summary
}
