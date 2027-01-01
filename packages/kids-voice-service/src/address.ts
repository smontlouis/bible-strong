import type { PageVoice } from './page'
import type { Script } from './script'

/** Raised when the pages must be made again from what was read: other silences, another level. */
const RECIPE = 2

export type Asked = { language: string; story: string; page: number }

/** `/v1/es/elie-1/1`: a page of a story, from 1. */
export const askedBy = (pathname: string): Asked | undefined => {
  const [, language, story, page] =
    /^\/v1\/([a-z]{2})\/([a-z0-9-]{1,60})\/([1-9]\d?)$/.exec(pathname) ?? []
  return language ? { language, story, page: Number(page) } : undefined
}

export const digest = async (content: string | Uint8Array<ArrayBuffer>) => {
  const bytes = typeof content === 'string' ? new TextEncoder().encode(content) : content
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return Array.from(hash.subarray(0, 6), byte => byte.toString(16).padStart(2, '0')).join('')
}

/**
 * Where a page told is described, or nothing when the story has no such page. A corrected text is
 * another address, for its page alone.
 */
export const pageKey = async ({ voice, stories }: Script, asked: Asked) => {
  const story = stories[asked.story]
  const text = story?.pages[asked.page - 1]
  if (!text) return undefined
  const from = JSON.stringify([RECIPE, voice, text, story.waits, story.hard?.[asked.page - 1]])
  return `kids/told/${asked.language}/${asked.story}-${asked.page}.${await digest(from)}.json`
}

/**
 * Where what ElevenLabs read is kept, as it came: the page can be made again, better, without paying
 * for it twice. Its sound ends in `.pcm`, its letters in `.json`.
 */
export const takeKey = async (
  { language, story, page }: Asked,
  model: string,
  voice: string,
  text: string
) => `kids/takes/${language}/${story}-${page}.${await digest(JSON.stringify([model, voice, text]))}`

/** Its sound, named as the voices made ahead (`soundKey` of the application). */
export const soundKey = (
  { language, story, page }: Asked,
  [hash]: PageVoice['file'],
  folder: '' | 'low/' = ''
) => `kids/files/l/${language}/${folder}${story}-${page}.${hash}.mp3`

/** The first story of each series is for everyone (`useKidsListening` of the application). */
export const isFree = (story: string) => story.endsWith('-1')
