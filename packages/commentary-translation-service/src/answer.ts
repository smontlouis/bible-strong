import { buildCommentaryResourceSections } from '@bible-strong/resource-domain/contracts/commentarySections'
import { comesFromTheApp, isLocal } from '@bible-strong/worker-access/app-check'
import { hasPremium } from '@bible-strong/worker-access/premium'

import { askedBy, keptAt, type Asked } from './address'

/** The original, as the application shows it. It is read here: no text comes from a reader. */
const originalOf = async ({ entry, source, book, chapter, sectionId }: Asked, api: string) => {
  const response = await fetch(
    `${api}/v1/commentaries/${entry.publicationId}/${source}/chapters/${book}/${chapter}`,
    { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(10_000) }
  )
  if (response.status === 404) return undefined
  if (!response.ok) throw new Error(`The Resource API answered ${response.status}`)
  const { serializedComments } = await response.json<{ serializedComments: string }>()
  const comments = JSON.parse(serializedComments) as Record<string, string>
  return buildCommentaryResourceSections({ entry, language: source, book, chapter, comments }).find(
    section => section.id === sectionId
  )?.content
}

const PRIVATE = { 'cache-control': 'private, no-store' }
export const refuse = (status: number) => new Response(null, { status, headers: PRIVATE })

/** `503`: not before tomorrow. `502`: it failed, and may be asked for again in a while. */
const REFUSALS = { limit: 503, failed: 502 }

export const answer = async (
  request: Request,
  env: Env,
  ctx: Pick<ExecutionContext, 'waitUntil'>
): Promise<Response> => {
  if (request.method !== 'GET') return refuse(405)
  const asked = askedBy(new URL(request.url).pathname)
  if (!asked) return refuse(404)

  // Before anything else, and for a translation already made too: reading one is what is paid for.
  const app = await comesFromTheApp(
    request,
    env.FIREBASE_APP_CHECK_PROJECT_NUMBER,
    env.FIREBASE_APP_CHECK_ALLOWED_APP_IDS
  )
  if (!app) return refuse(401)
  const paid =
    isLocal(env.FIREBASE_APP_CHECK_ALLOWED_APP_IDS) ||
    (await hasPremium(request, env.FIREBASE_PROJECT, env.REVENUECAT_API_KEY))
  if (!paid) return refuse(403)

  const content = await originalOf(asked, env.RESOURCES_API)
  if (!content) return refuse(404)
  const key = await keptAt(asked, content)
  const kept = await env.TRANSLATIONS.get(key)
  if (kept)
    return new Response(kept.body, { headers: { ...PRIVATE, 'content-type': 'application/json' } })

  const address = request.headers.get('cf-connecting-ip') ?? ''
  if (!(await env.TRANSLATING_RATE_LIMITER.limit({ key: address })).success) return refuse(429)

  const making = env.SECTIONS.get(env.SECTIONS.idFromName(key)).translate(asked, key, content)
  // A reader who leaves must not lose the translation for the next one.
  ctx.waitUntil(Promise.resolve(making).catch(() => undefined))
  const made = await making
  if (typeof made === 'string') return refuse(REFUSALS[made])
  return Response.json(made, { status: 'content' in made ? 200 : 202, headers: PRIVATE })
}
