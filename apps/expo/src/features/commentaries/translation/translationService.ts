import { getCurrentAuthUser } from '~helpers/firebaseAuthRuntime'
import { getResourceAppCheckToken } from '~helpers/resourceAppCheck'
import { FIREBASE_APP_CHECK_HEADER, runWithRequestDeadline } from '~helpers/resourceAppCheckRequest'

/** The service that translates the sections of the commentaries, for Premium (ADR-0139). */
const SERVICE_URL = (
  process.env.EXPO_PUBLIC_TRANSLATIONS_URL || 'https://translations.bible-strong.app'
).replace(/\/$/, '')

/** The service answers within twenty seconds or so, with how far it is if it has not finished. */
const ANSWER_TIMEOUT = 40_000
/** The longest sections take one or two minutes. Past this, something is wrong. */
const PATIENCE = 5 * 60_000
/** Too much asked for at once from the same address. */
const CROWDED_AGAIN = 6_000

export type TranslatedSection = { content: string }
export type TranslationProgress = { done: number; total: number }

/** The service answered, and has no translation of this section now. */
export class TranslationError extends Error {
  constructor(readonly status: number) {
    super(`COMMENTARY_TRANSLATION_${status}`)
  }
}

const wait = (time: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, time)
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(new Error('COMMENTARY_TRANSLATION_ABORTED'))
    })
  })

/** The service knows a section by the end of its identity: its verses, and its rank if it has one. */
export const translationUrl = ({
  target,
  commentary,
  source,
  book,
  chapter,
  sectionId,
}: {
  target: string
  commentary: string
  source: string
  book: number
  chapter: number
  sectionId: string
}) => {
  const place = `${commentary}-${source}-${book}-${chapter}-`
  if (!sectionId.startsWith(place)) return undefined
  return `${SERVICE_URL}/v1/${target}/${commentary}/${source}/${book}/${chapter}/${sectionId.slice(place.length)}`
}

/** The application and the account, which every translation asks for: it is read with Premium. */
const proofs = async (renewed: boolean) => {
  const [appCheck, account] = await Promise.all([
    getResourceAppCheckToken(renewed),
    getCurrentAuthUser()?.getIdToken(renewed),
  ])
  return {
    [FIREBASE_APP_CHECK_HEADER]: appCheck,
    ...(account ? { Authorization: `Bearer ${account}` } : {}),
  }
}

/** A section in the reader's language, which the first of its readers waits for. */
export const loadTranslation = async (
  url: string,
  signal: AbortSignal,
  onProgress: (progress: TranslationProgress) => void
): Promise<TranslatedSection> => {
  const since = Date.now()
  let renewed = false
  let crowded = false
  while (Date.now() - since < PATIENCE) {
    const headers = await proofs(renewed)
    const response = await runWithRequestDeadline(
      inner => fetch(url, { headers, signal: inner }),
      signal,
      ANSWER_TIMEOUT
    )
    if (response.status === 202) {
      onProgress((await response.json()) as TranslationProgress)
      continue
    }
    if (response.ok) return (await response.json()) as TranslatedSection
    // A proof can be out of date, and a Premium just bought unknown to the token: once again.
    if (response.status === 401 && !renewed) {
      renewed = true
      continue
    }
    if (response.status === 429 && !crowded) {
      crowded = true
      await wait(CROWDED_AGAIN, signal)
      continue
    }
    throw new TranslationError(response.status)
  }
  throw new TranslationError(504)
}
