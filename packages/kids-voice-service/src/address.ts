import type { PageVoice } from './page'
import type { Script } from './script'

/** Raised when the same text must be read again: another model, other silences. */
const RECIPE = 1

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
export const pageKey = async ({ voice, gain, stories }: Script, asked: Asked) => {
  const story = stories[asked.story]
  const text = story?.pages[asked.page - 1]
  if (!text) return undefined
  const from = JSON.stringify([
    RECIPE,
    voice,
    gain,
    text,
    story.waits,
    story.hard?.[asked.page - 1],
  ])
  return `kids/told/${asked.language}/${asked.story}-${asked.page}.${await digest(from)}.json`
}

/** Its sound, named as the voices made ahead (`soundKey` of the application). */
export const soundKey = ({ language, story, page }: Asked, [hash]: PageVoice['file']) =>
  `kids/files/l/${language}/${story}-${page}.${hash}.mp3`
