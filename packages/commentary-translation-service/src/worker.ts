import { DurableObject } from 'cloudflare:workers'

import Anthropic from '@anthropic-ai/sdk'
import { answerWithCors } from '@bible-strong/worker-access/cors'

import type { Asked } from './address'
import { answer, refuse } from './answer'
import { translateWith } from './claude'
import { translateSection, type Made, type Progress, type Translated, type Tries } from './making'

/** How long a request waits for a section before it answers how far it is. */
const PATIENCE = 20_000

/** The letters sent to the model today, all sections together. */
export class Spending extends DurableObject<Env> {
  async allow(letters: number) {
    const day = new Date().toISOString().slice(0, 10)
    const last = await this.ctx.storage.get<{ day: string; letters: number }>('spent')
    const spent = (last?.day === day ? last.letters : 0) + letters
    if (spent > Number(this.env.DAILY_LETTERS)) return false
    await this.ctx.storage.put('spent', { day, letters: spent })
    return true
  }
}

/** Translates one section, once: those who ask for it meanwhile wait for the same translation. */
export class SectionTranslator extends DurableObject<Env> {
  private making: Promise<Made> | undefined
  private progress: Progress = { done: 0, total: 0 }

  async translate(asked: Asked, key: string, content: string): Promise<Made | Progress> {
    this.making ??= this.made(asked, key, content).finally(() => (this.making = undefined))
    let late: ReturnType<typeof setTimeout> | undefined
    const tired = new Promise<'tired'>(resolve => {
      late = setTimeout(() => resolve('tired'), PATIENCE)
    })
    const first = await Promise.race([this.making, tired]).finally(() => clearTimeout(late))
    return first === 'tired' ? this.progress : first
  }

  private async made(asked: Asked, key: string, content: string) {
    const { TRANSLATIONS, SPENDING, MODEL, ANTHROPIC_API_KEY, ANTHROPIC_ADDRESS } = this.env
    const { storage } = this.ctx
    // Another reader may have had it made while this one was on the way.
    const kept = await TRANSLATIONS.get(key)
    if (kept) return kept.json<Translated>()
    const client = new Anthropic({
      apiKey: ANTHROPIC_API_KEY,
      baseURL: ANTHROPIC_ADDRESS,
      timeout: 90_000,
    })
    const made = await translateSection({
      content,
      source: asked.source,
      target: asked.target,
      work: `“${asked.entry.title}”, by ${asked.entry.author}`,
      model: MODEL,
      translate: translateWith(client, MODEL),
      allow: letters => SPENDING.get(SPENDING.idFromName('all')).allow(letters),
      tries: {
        get: () => storage.get<Tries>('tries'),
        put: tries => storage.put('tries', tries),
      },
      batches: {
        get: index => storage.get<string[]>(`batch:${index}`),
        put: (index, texts) => storage.put(`batch:${index}`, texts),
      },
      onProgress: progress => (this.progress = progress),
    })
    if (typeof made === 'string') return made
    await TRANSLATIONS.put(key, JSON.stringify(made), {
      httpMetadata: { contentType: 'application/json' },
    })
    await storage.deleteAll()
    return made
  }
}

export default {
  fetch: (request, env, ctx) =>
    answerWithCors(request, env.WEB_ORIGINS, () =>
      answer(request, env, ctx).catch(error => {
        console.error('[Commentaries] A section could not be translated:', error)
        return refuse(502)
      })
    ),
} satisfies ExportedHandler<Env>
