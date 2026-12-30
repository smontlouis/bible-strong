import { getCurrentAuthUser } from '~helpers/firebaseAuthRuntime'
import { getResourceAppCheckToken } from '~helpers/resourceAppCheck'
import { FIREBASE_APP_CHECK_HEADER, runWithRequestDeadline } from '~helpers/resourceAppCheckRequest'

import { kidsPageVoice } from '../kidsConfig'
import { readKept, writeKept } from '../kidsStorage'
import type { PageVoice } from './pages'

/**
 * The first listener of a page waits for it to be made, about five seconds. A slow one takes longer:
 * with what is asked again below, it stays under what the player waits (`PAGE_WAIT`).
 */
const MAKE_TIMEOUT = 35_000
/** A request lost early is asked once more: the service goes on with a page it has begun. */
const LOST_EARLY = 8_000
const LOST_AGAIN = 1_000
/** Too many pages asked for at once from the same address. */
const CROWDED_AGAIN = 5_000

const wait = (time: number) => new Promise(resolve => setTimeout(resolve, time))

/** The service answered, and has no voice for this page now. */
export class PageVoiceError extends Error {
  constructor(readonly status: number) {
    super(`KIDS_VOICE_${status}`)
  }
}

/** What the service asks before it makes a page: the application, and an account with Premium. */
const makerHeaders = async (renewed: boolean): Promise<Record<string, string>> => {
  const [appCheck, account] = await Promise.all([
    getResourceAppCheckToken(renewed),
    getCurrentAuthUser()?.getIdToken(renewed),
  ])
  return {
    [FIREBASE_APP_CHECK_HEADER]: appCheck,
    ...(account ? { Authorization: `Bearer ${account}` } : {}),
  }
}

const ask = async (url: string) => {
  const fetched = (headers?: Record<string, string>) =>
    runWithRequestDeadline(signal => fetch(url, { signal, headers }), undefined, MAKE_TIMEOUT)
  let response = await fetched()
  // What is made already needs no proof; what is not does, and a proof can be out of date.
  for (const renewed of [false, true])
    if (response.status === 401) response = await fetched(await makerHeaders(renewed))
  return response
}

const askPatiently = async (url: string) => {
  const since = Date.now()
  let response: Response
  try {
    response = await ask(url)
  } catch (error) {
    if (Date.now() - since > LOST_EARLY) throw error
    await wait(LOST_AGAIN)
    return ask(url)
  }
  if (response.status !== 429) return response
  await wait(CROWDED_AGAIN)
  return ask(url)
}

/**
 * The voice of a page: made already, or made now for a listener of the application. What was heard
 * on this device is heard again without a network.
 */
export const loadPageVoice = async (language: string, storyId: string, page: number) => {
  const key = `told/${language}/${storyId}-${page + 1}.json`
  try {
    const response = await askPatiently(kidsPageVoice(language, storyId, page))
    if (!response.ok) throw new PageVoiceError(response.status)
    const text = await response.text()
    const voice = JSON.parse(text) as PageVoice
    void writeKept(key, text).catch(() => undefined)
    return voice
  } catch (error) {
    // Not for who may no longer hear it.
    const kept =
      error instanceof PageVoiceError && error.status === 403 ? undefined : await readKept(key)
    if (kept) return JSON.parse(kept) as PageVoice
    throw error
  }
}
