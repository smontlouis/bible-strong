import type { Atlas, PathObject, StripLoop } from './kidsCatalog'
import type { LiveVoice } from './listen/pages'
import type { Score, SoundFiles, Sounds, Voice } from './listen/score'

/**
 * The files of the children's stories on the media host (ADR-0133), as the workshop makes them
 * (apps/resource-studio/workflows/kids-stories). Only `catalog.json` changes: every other address
 * holds the hash of its own content.
 */
const FORMAT = 'bible-strong-kids'
const VERSION = 1

export type KidsDocument = { hash: string; bytes: number }
export type KidsPointer = {
  index: KidsDocument
  texts: Record<string, { titles: KidsDocument; stories: KidsDocument }>
}

/** [hash, bytes, ThumbHash] of a picture, by its name (`p/noel-1-3`). */
export type KidsFile = [hash: string, bytes: number, thumbhash?: string]
export type KidsFiles = Record<string, KidsFile>

export type KidsIndex = {
  series: {
    k: string
    h: {
      /** Episode in its series, from 1. */
      e: number
      /** Age from which it is told. */
      a: number
      /** Minutes to read it aloud. */
      m: number
      /** Number of pages. */
      n: number
      /** The page whose picture is the cover, from 1. */
      c: number
      /** The people met in it, as positions in `people`. */
      g: number[]
    }[]
  }[]
  /** `u` is the same person in the app's own Bible dictionary. */
  people: { s: string; u?: string }[]
  periods: { bg: { f: string; c: string; s: string[]; water?: boolean }[] }[]
  objects: Record<string, PathObject[]>
  atlas: Record<string, Atlas>
  loops: StripLoop[]
  files: KidsFiles
}

/** What the path, the lists and the search read, in one language. */
export type KidsTitles = {
  periods: { t: string; d: string }[]
  series: Record<string, string>
  stories: Record<string, { t: string; r: string; w?: string }>
  people: Record<string, { n: string; d: string }>
}

/** What a story and a person's card read. */
export type KidsWords = {
  stories: Record<string, { p: string[]; q: string; x: [slug: string, ...words: string[]][] }>
  people: Record<string, { t: string[]; q?: string }>
}

/** `audio.json`: the stories that are told aloud, by language. */
export type KidsAudioPointer = {
  scores: KidsDocument
  /** With how many stories each language has. */
  voices: Record<string, KidsDocument & { stories: number }>
  words?: Record<string, KidsDocument>
  /** How the storyteller says them. */
  moods?: Record<string, KidsDocument>
}
/**
 * When each word of a story is said, page by page, a word being what stands between two spaces: in
 * twentieths of a second, counted from the word before it.
 */
export type KidsSpokenWords = { stories: Record<string, number[][]> }

/** The same, in seconds of the recording. */
export const wordTimes = (pages: number[][]) => {
  let at = 0
  return pages.map(page => page.map(step => (at += step) / 20))
}
/**
 * The directions of the voice, page by page: the place of a word, then the place in `names` of the
 * mood it is said in from there on, and so on.
 */
export type KidsMoods = { names: string[]; stories: Record<string, number[][]> }

export type KidsScores = { sounds: Sounds; scores: Record<string, Score> }
/** A story is told by one file made ahead, or page by page as it is listened to (ADR-0138). */
export type KidsVoices = { stories: Record<string, Voice | LiveVoice> }

/** A file of this format, or nothing when it is another version or not one at all. */
export const parseKids = <T>(text: string): T | undefined => {
  try {
    const value = JSON.parse(text)
    return value?.format === FORMAT && value.version === VERSION ? (value as T) : undefined
  } catch {
    return undefined
  }
}

/** The languages the stories exist in are those of the app; another one reads English. */
export const wordsLanguage = (pointer: KidsPointer, language: string) =>
  pointer.texts[language] ? language : 'en'

export const documentKey = (folder: string, { hash }: KidsDocument) => `${folder}/${hash}.json`

/** A voice (`l/fr/noel-6`, or a page of it, `l/es/noel-6-2`), or a sound (`s/e-donkey`). */
export const isSound = (name: string) => /^[ls]\//.test(name)

/** The name of its light version, for a slow connection. */
export const lightName = (name: string) => name.replace(/[^/]+$/, 'low/$&')

/** Painted pages and portraits are AVIF; the path and its loops, drawn as it scrolls, WebP. */
export const fileKey = (name: string, hash: string) =>
  `files/${name}.${hash}.${isSound(name) ? 'mp3' : /^[ptvd]\//.test(name) ? 'avif' : 'webp'}`

/** The name and hash of a kept file, from its folder and file name. */
export const readFileName = (folder: string, file: string) => {
  const match = /^(.+)\.([0-9a-f]{12})\.(?:avif|webp|mp3)$/.exec(file)
  return match ? { name: `${folder}/${match[1]}`, hash: match[2] } : undefined
}

/** The path, the covers and the portraits: what every page of the section needs. */
export const BASE_PACK = 'base'

/** Which download a picture belongs to: a series has its pages, all the rest goes together. */
export const packOf = (name: string) =>
  name.startsWith('p/') ? name.slice(2).replace(/-\d+-\d+$/, '') : BASE_PACK

const VOICE_PACK = 'voice/'
export const isVoicePack = (key: string) => key.startsWith(VOICE_PACK)
/** The voices of a series (`noel`) in a language, or that of its first story alone (`noel-1`). */
export const voicePack = (language: string, what: string) => `${VOICE_PACK}${language}/${what}`
export const seriesOfVoices = (pack: string) =>
  pack.slice(pack.lastIndexOf('/') + 1).replace(/-\d+$/, '')

/**
 * The voices of each series with the sounds of their scores, for the stories told by one file. The
 * others are made page by page as they are listened to: only what was heard is kept of them.
 */
export const voicePacksOf = (
  language: string,
  { stories }: KidsVoices,
  { sounds, scores }: KidsScores
) => {
  const files: KidsFiles = {}
  const know = (name: string, { file, light }: SoundFiles) => {
    files[name] = file
    if (light) files[lightName(name)] = light
  }
  for (const [name, sound] of Object.entries(sounds)) know(`s/${name}`, sound)
  const names: Record<string, Set<string>> = {}
  for (const [id, voice] of Object.entries(stories)) {
    if (!('file' in voice)) continue
    const mine = `l/${language}/${id}`
    know(mine, voice)
    const { music = [], places = [], noises = [] } = scores[id] ?? {}
    const heard = [...music, ...places, ...noises].flatMap(({ sound }) =>
      sound && sounds[sound] ? [`s/${sound}`] : []
    )
    for (const what of [id.replace(/-\d+$/, ''), ...(id.endsWith('-1') ? [id] : [])]) {
      const pack = (names[voicePack(language, what)] ??= new Set())
      for (const name of [mine, ...heard]) pack.add(name)
    }
  }
  const packs = Object.fromEntries(
    Object.entries(names).map(([key, set]): [string, KidsPack] => [
      key,
      { names: [...set], bytes: [...set].reduce((sum, name) => sum + files[name][1], 0) },
    ])
  )
  return { files, packs }
}

export type KidsPack = { names: string[]; bytes: number }

export const packsOf = (files: KidsFiles): Record<string, KidsPack> => {
  const packs: Record<string, KidsPack> = {}
  for (const [name, [, bytes]] of Object.entries(files)) {
    const pack = (packs[packOf(name)] ??= { names: [], bytes: 0 })
    pack.names.push(name)
    pack.bytes += bytes
  }
  return packs
}
