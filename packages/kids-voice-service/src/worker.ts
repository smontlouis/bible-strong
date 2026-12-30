import { DurableObject } from 'cloudflare:workers'

// By its file: wrangler takes a module of WebAssembly only from an address that ends so.
import lame from '../node_modules/wasm-media-encoders/wasm/mp3.wasm'

import { askedBy, pageKey, type Asked } from './address'
import { comesFromTheApp, isLocal } from './appCheck'
import { read } from './elevenlabs'
import { encode } from './encode'
import { makePage, type Made, type Tries } from './making'
import { hasPremium, isFree } from './premium'
import type { Script } from './script'
import type { Take } from './sound'

/** The address asked for stays the same: a corrected text gets another voice behind it. */
const A_WHILE = 'public, max-age=300'
const POINTER_LIFE = 60_000

// The scripts last read: one per language, kept until the pointer names another.
let pointer: { at: number; scripts: Record<string, { hash: string }> } | undefined
const scripts = new Map<string, { hash: string; script: Promise<Script | undefined> }>()

const scriptOf = async (env: Env, language: string) => {
  if (!pointer || Date.now() - pointer.at > POINTER_LIFE) {
    const audio = await env.MEDIA.get('kids/audio.json')
    const value = await audio?.json<{ scripts?: Record<string, { hash: string }> }>()
    pointer = { at: Date.now(), scripts: value?.scripts ?? {} }
  }
  const hash = pointer.scripts[language]?.hash
  if (!hash) return undefined
  let one = scripts.get(language)
  if (one?.hash !== hash) {
    const script = env.MEDIA.get(`kids/scripts/${language}/${hash}.json`).then(file =>
      file?.json<Script>()
    )
    one = { hash, script }
    scripts.set(language, one)
    // A failure is not kept: the next reader asks again.
    script.then(
      found => found || scripts.delete(language),
      () => scripts.delete(language)
    )
  }
  return one.script
}

/** The credits spent today by all the pages together. */
export class Spending extends DurableObject<Env> {
  async allow(credits: number) {
    const day = new Date().toISOString().slice(0, 10)
    const last = await this.ctx.storage.get<{ day: string; credits: number }>('spent')
    const spent = (last?.day === day ? last.credits : 0) + credits
    if (spent > Number(this.env.DAILY_CREDITS)) return false
    await this.ctx.storage.put('spent', { day, credits: spent })
    return true
  }
}

/** Makes one page, once: those who ask for it meanwhile wait for the same one. */
export class PageMaker extends DurableObject<Env> {
  private making: Promise<Made> | undefined
  private unsaved: { take?: Take } = {}

  make(asked: Asked, key: string) {
    this.making ??= this.told(asked, key).finally(() => (this.making = undefined))
    return this.making
  }

  private async told(asked: Asked, key: string) {
    const { MEDIA, SPENDING, ELEVENLABS_API_KEY, ELEVENLABS_ADDRESS } = this.env
    return makePage({
      asked,
      key,
      media: MEDIA,
      script: await scriptOf(this.env, asked.language),
      read: page => read({ ...page, key: ELEVENLABS_API_KEY, address: ELEVENLABS_ADDRESS }),
      encode: (samples, quality) => encode(samples, lame, quality),
      allow: credits => SPENDING.get(SPENDING.idFromName('all')).allow(credits),
      tries: {
        get: () => this.ctx.storage.get<Tries>('tries'),
        put: tries => this.ctx.storage.put('tries', tries),
      },
      unsaved: this.unsaved,
    })
  }
}

/** `503`: not before tomorrow. `502`: it failed, and may be asked for again in a while. */
const REFUSALS = { limit: 503, unread: 502, unknown: 404 }

const answer = async (request: Request, env: Env, ctx: ExecutionContext): Promise<Response> => {
  const refuse = (status: number) =>
    new Response(null, { status, headers: { 'cache-control': 'no-store' } })
  if (request.method !== 'GET') return refuse(405)
  const asked = askedBy(new URL(request.url).pathname)
  const script = asked && (await scriptOf(env, asked.language))
  const key = script && (await pageKey(script, asked))
  if (!key) return refuse(404)

  const kept = await env.MEDIA.get(key)
  const headers = { 'content-type': 'application/json', 'cache-control': A_WHILE }
  if (kept) return new Response(kept.body, { headers })

  // What is already made is public, like the pictures; making more costs something.
  const app = await comesFromTheApp(
    request,
    env.FIREBASE_APP_CHECK_PROJECT_NUMBER,
    env.FIREBASE_APP_CHECK_ALLOWED_APP_IDS
  )
  if (!app) return refuse(401)
  const paid =
    isFree(asked.story) ||
    isLocal(env.FIREBASE_APP_CHECK_ALLOWED_APP_IDS) ||
    (await hasPremium(request, env.FIREBASE_PROJECT, env.REVENUECAT_API_KEY))
  if (!paid) return refuse(403)
  const address = request.headers.get('cf-connecting-ip') ?? ''
  if (!(await env.MAKING_RATE_LIMITER.limit({ key: address })).success) return refuse(429)

  const making = env.PAGES.get(env.PAGES.idFromName(key)).make(asked, key)
  // A listener who leaves must not lose the page for the next one: it is finished, and kept.
  ctx.waitUntil(Promise.resolve(making).catch(() => undefined))
  const voice = await making
  return typeof voice === 'string' ? refuse(REFUSALS[voice]) : Response.json(voice, { headers })
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('origin') ?? ''
    const cors: Record<string, string> = { vary: 'origin' }
    if (env.WEB_ORIGINS.split(',').includes(origin)) {
      cors['access-control-allow-origin'] = origin
      cors['access-control-allow-headers'] = 'authorization, x-firebase-appcheck'
      cors['access-control-max-age'] = '86400'
    }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    const response = await answer(request, env, ctx).catch(error => {
      console.error('[Kids] A page could not be told:', error)
      return new Response(null, { status: 502, headers: { 'cache-control': 'no-store' } })
    })
    for (const [name, value] of Object.entries(cors)) response.headers.set(name, value)
    return response
  },
} satisfies ExportedHandler<Env>
