import { digest, soundKey, takeKey, type Asked } from './address'
import { CREDITS, MODEL } from './elevenlabs'
import { describe, tellable, type PageVoice } from './page'
import { asked as askedText, type Script } from './script'
import { pageOf, type Take } from './sound'

// A description names its own content, a sound its hash: neither ever changes.
const FOREVER = 'public, max-age=31536000, immutable'

/** What the making of a page needs of the bucket. */
export type Media = {
  get: (
    key: string
  ) => Promise<{ json: <T>() => Promise<T>; arrayBuffer: () => Promise<ArrayBuffer> } | null>
  put: (
    key: string,
    value: string | ArrayBufferView,
    options?: { httpMetadata: { contentType: string; cacheControl: string } }
  ) => Promise<unknown>
}

/**
 * What a page has been read for without giving a voice: ElevenLabs may ask its credits all the same.
 * `wrong`: how many times, ever, the voice said something else than the text.
 */
export type Tries = { day: string; today: number; at: number; wrong: number }
const TRIES_A_DAY = 3
const WRONG_READINGS = 4
/** ElevenLabs is left alone after a failure, however many listeners ask. */
const REST = 60_000

const dayOf = (now: number) => new Date(now).toISOString().slice(0, 10)
/** What stands in the way of another reading, if anything. */
export const refusal = (tries: Tries | undefined, now: number) => {
  if (!tries) return undefined
  if (tries.wrong >= WRONG_READINGS) return 'unread'
  if (tries.day === dayOf(now) && tries.today >= TRIES_A_DAY) return 'limit'
  return now - tries.at < REST ? 'unread' : undefined
}
export const failedAgain = (tries: Tries | undefined, now: number, wrong: boolean): Tries => ({
  day: dayOf(now),
  today: (tries?.day === dayOf(now) ? tries.today : 0) + 1,
  at: now,
  wrong: (tries?.wrong ?? 0) + (wrong ? 1 : 0),
})

/** `limit`: not before tomorrow. `unread`: it failed, and rests before the next try. */
export type Made = PageVoice | 'limit' | 'unread' | 'unknown'

export type Making = {
  asked: Asked
  key: string
  media: Media
  script: Script | undefined
  read: (page: { text: string; voice: string; language: string }) => Promise<Take>
  encode: (samples: Float32Array, quality: 'usual' | 'light') => Promise<Uint8Array<ArrayBuffer>>
  /** Counts credits before they are spent; refuses beyond those of the day. */
  allow: (credits: number) => Promise<boolean>
  tries: { get: () => Promise<Tries | undefined>; put: (tries: Tries) => Promise<unknown> }
  /** What was read and could not be kept in the bucket yet. */
  unsaved: { take?: Take }
  now?: () => number
}

const keptTake = async (media: Media, key: string): Promise<Take | undefined> => {
  const [sound, letters] = await Promise.all([media.get(`${key}.pcm`), media.get(`${key}.json`)])
  if (!sound || !letters) return undefined
  return {
    samples: Float32Array.from(new Int16Array(await sound.arrayBuffer()), sample => sample / 32768),
    letters: await letters.json<Take['letters']>(),
  }
}

const keepTake = async (media: Media, key: string, { samples, letters }: Take) => {
  await media.put(
    `${key}.pcm`,
    Int16Array.from(samples, sample => sample * 32768)
  )
  await media.put(`${key}.json`, JSON.stringify(letters))
}

/** Makes a page, and has it read only when nothing of it is kept. */
export const makePage = async ({
  asked,
  key,
  media,
  script,
  read,
  encode,
  allow,
  tries,
  unsaved,
  now = Date.now,
}: Making): Promise<Made> => {
  const kept = await media.get(key)
  if (kept) return kept.json<PageVoice>()
  const story = script?.stories[asked.story]
  const page = story?.pages[asked.page - 1]
  if (!script || !page) return 'unknown'
  const text = askedText(page)
  const takeAt = await takeKey(asked, MODEL, script.voice, text)

  let take = unsaved.take ?? (await keptTake(media, takeAt))
  const isNew = !take
  if (!take) {
    const before = await tries.get()
    const refused = refusal(before, now())
    if (refused) return refused
    tellable(page)
    if (!(await allow(Math.ceil(text.length * CREDITS)))) return 'limit'
    try {
      take = await read({ text, voice: script.voice, language: asked.language })
    } catch (error) {
      await tries.put(failedAgain(before, now(), false))
      throw error
    }
  }
  const made = pageOf(take)
  let told: Omit<PageVoice, 'file' | 'light'>
  try {
    told = describe(page, made, story.waits, story.hard?.[asked.page - 1])
  } catch (error) {
    if (isNew) await tries.put(failedAgain(await tries.get(), now(), true))
    throw error
  }
  // Only now: a voice that did not say the text must be read again. It is paid for: if the bucket
  // refuses it, the next listener finds it here.
  if (isNew || unsaved.take) {
    unsaved.take = take
    await keepTake(media, takeAt, take)
    unsaved.take = undefined
  }
  const publish = async (quality: 'usual' | 'light'): Promise<PageVoice['file']> => {
    const sound = await encode(made.samples, quality)
    const file: PageVoice['file'] = [await digest(sound), sound.length]
    await media.put(soundKey(asked, file, quality === 'light' ? 'low/' : ''), sound, {
      httpMetadata: { contentType: 'audio/mpeg', cacheControl: FOREVER },
    })
    return file
  }
  const voice: PageVoice = { file: await publish('usual'), light: await publish('light'), ...told }
  // Last: a page described is a page that can be heard.
  await media.put(key, JSON.stringify(voice), {
    httpMetadata: { contentType: 'application/json', cacheControl: FOREVER },
  })
  return voice
}
