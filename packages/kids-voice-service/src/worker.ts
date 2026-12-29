import { DurableObject } from 'cloudflare:workers'

// By its file: wrangler takes a module of WebAssembly only from an address that ends so.
import lame from '../node_modules/wasm-media-encoders/wasm/mp3.wasm'

import { askedBy, digest, pageKey, soundKey, takeKey, type Asked } from './address'
import { comesFromTheApp, isLocal } from './appCheck'
import { CREDITS, MODEL, read } from './elevenlabs'
import { encode } from './encode'
import { describe, tellable, type PageVoice } from './page'
import { hasPremium, isFree } from './premium'
import { asked as askedText, type Script } from './script'
import { pageOf, type Take } from './sound'

// A description names its own content, a sound its hash: neither ever changes.
const FOREVER = 'public, max-age=31536000, immutable'
/** The address asked for does not: a corrected text gets another voice behind it. */
const A_WHILE = 'public, max-age=300'
const POINTER_LIFE = 60_000
/** How many times a day a page is paid for when the voice says something else than its text. */
const READINGS = 2
const today = () => new Date().toISOString().slice(0, 10)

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

const keptTake = async (env: Env, key: string): Promise<Take | undefined> => {
  const [sound, letters] = await Promise.all([
    env.MEDIA.get(`${key}.pcm`),
    env.MEDIA.get(`${key}.json`),
  ])
  if (!sound || !letters) return undefined
  return {
    samples: Float32Array.from(new Int16Array(await sound.arrayBuffer()), sample => sample / 32768),
    letters: await letters.json<Take['letters']>(),
  }
}

const keepTake = async (env: Env, key: string, { samples, letters }: Take) => {
  await env.MEDIA.put(
    `${key}.pcm`,
    Int16Array.from(samples, sample => sample * 32768)
  )
  await env.MEDIA.put(`${key}.json`, JSON.stringify(letters))
}

/** The credits spent today by all the pages together. */
export class Spending extends DurableObject<Env> {
  async allow(credits: number) {
    const day = today()
    const last = await this.ctx.storage.get<{ day: string; credits: number }>('spent')
    const spent = (last?.day === day ? last.credits : 0) + credits
    if (spent > Number(this.env.DAILY_CREDITS)) return false
    await this.ctx.storage.put('spent', { day, credits: spent })
    return true
  }
}

/** Makes one page, once: those who ask for it meanwhile wait for the same one. */
export class PageMaker extends DurableObject<Env> {
  private making: Promise<PageVoice | undefined> | undefined

  make(asked: Asked, key: string) {
    this.making ??= this.told(asked, key).finally(() => (this.making = undefined))
    return this.making
  }

  /** How many times the voice said something else today, with those just added. */
  private async misread(more = 0) {
    const day = today()
    const last = await this.ctx.storage.get<{ day: string; times: number }>('misread')
    const times = (last?.day === day ? last.times : 0) + more
    if (more) await this.ctx.storage.put('misread', { day, times })
    return times
  }

  private async told(asked: Asked, key: string): Promise<PageVoice | undefined> {
    const kept = await this.env.MEDIA.get(key)
    if (kept) return kept.json<PageVoice>()
    const script = await scriptOf(this.env, asked.language)
    const story = script?.stories[asked.story]
    const page = story?.pages[asked.page - 1]
    if (!script || !page) return undefined
    const text = askedText(page)
    const takeAt = await takeKey(asked, MODEL, script.voice, text)
    let take = await keptTake(this.env, takeAt)
    const paid = !take
    if (!take) {
      if ((await this.misread()) >= READINGS) return undefined
      tellable(page)
      const spending = this.env.SPENDING.get(this.env.SPENDING.idFromName('all'))
      if (!(await spending.allow(Math.ceil(text.length * CREDITS)))) return undefined
      take = await read({
        text,
        voice: script.voice,
        language: asked.language,
        key: this.env.ELEVENLABS_API_KEY,
        address: this.env.ELEVENLABS_ADDRESS,
      })
    }
    const made = pageOf(take)
    let told: Omit<PageVoice, 'file'>
    try {
      told = describe(page, made, story.waits, story.hard?.[asked.page - 1])
    } catch (error) {
      if (paid) await this.misread(1)
      throw error
    }
    // Only now: a voice that did not say the text must be read again.
    if (paid) await keepTake(this.env, takeAt, take)
    const sound = await encode(made.samples, lame)
    const voice: PageVoice = { file: [await digest(sound), sound.length], ...told }
    await this.env.MEDIA.put(soundKey(asked, voice.file), sound, {
      httpMetadata: { contentType: 'audio/mpeg', cacheControl: FOREVER },
    })
    // Last: a page described is a page that can be heard.
    await this.env.MEDIA.put(key, JSON.stringify(voice), {
      httpMetadata: { contentType: 'application/json', cacheControl: FOREVER },
    })
    return voice
  }
}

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
  return voice ? Response.json(voice, { headers }) : refuse(503)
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
