import { getResourceAppCheckToken } from '~helpers/resourceAppCheck'
import { FIREBASE_APP_CHECK_HEADER, runWithRequestDeadline } from '~helpers/resourceAppCheckRequest'

import { kidsPageVoice } from '../kidsConfig'
import type { PageVoice } from './pages'

/** The first listener of a page waits for it to be made, about five seconds. */
const MAKE_TIMEOUT = 40_000

/** The voice of a page: made already, or made now for a listener of the application. */
export const loadPageVoice = async (language: string, storyId: string, page: number) => {
  const url = kidsPageVoice(language, storyId, page)
  const ask = (headers?: Record<string, string>) =>
    runWithRequestDeadline(signal => fetch(url, { signal, headers }), undefined, MAKE_TIMEOUT)
  let response = await ask()
  if (response.status === 401)
    response = await ask({ [FIREBASE_APP_CHECK_HEADER]: await getResourceAppCheckToken() })
  if (!response.ok) throw new Error(`KIDS_VOICE_${response.status}`)
  return (await response.json()) as PageVoice
}
