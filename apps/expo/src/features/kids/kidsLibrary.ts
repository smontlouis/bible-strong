import {
  documentKey,
  parseKids,
  voicePacksOf,
  wordsLanguage,
  type KidsAudioPointer,
  type KidsDocument,
  type KidsIndex,
  type KidsMoods,
  type KidsPointer,
  type KidsScores,
  type KidsSpokenWords,
  type KidsTitles,
  type KidsVoices,
  type KidsWords,
} from './kidsFormat'
import { kidsMedia, slicePicture } from './kidsConfig'
import { openKidsFiles, openKidsSounds, prefetchKids } from './kidsFiles'
import { SLICE_COUNT } from './kidsPathLayout'
import { keepOnly, keepsFiles, readKept, writeKept } from './kidsStorage'

/**
 * The stories without their pictures: a pointer to the current files, the index, the titles and
 * the words of one language. Once read they stay on the device, so the section opens without a
 * network. A correction is fetched behind the page and shown at the next launch.
 */
const FETCH_TIMEOUT = 15_000
/** Once the page has opened. */
const REFRESH_AFTER = 3_000

const fetchText = async (key: string) => {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT)
  try {
    const response = await fetch(kidsMedia(key), { signal: controller.signal })
    if (!response.ok) throw new Error(`KIDS_FETCH_${response.status}: ${key}`)
    return await response.text()
  } finally {
    clearTimeout(timeout)
  }
}

/** The current file: the copy kept here, or the network's, which is then kept. */
const loadDocument = async <T>(folder: string, document: KidsDocument): Promise<T> => {
  const key = documentKey(folder, document)
  const kept = await readKept(key)
  const here = kept && parseKids<T>(kept)
  if (here) return here
  const text = await fetchText(key)
  const value = parseKids<T>(text)
  if (!value) throw new Error(`KIDS_FORMAT: ${key}`)
  // A device out of room still reads what it has just fetched.
  await writeKept(key, text).catch(() => undefined)
  return value
}

type Documents = (readonly [folder: string, document: KidsDocument])[]

/** A file of the media host that names the current ones, and the only one that changes. */
const createPointer = <P extends object>(
  key: string,
  documentsOf: (pointer: P, language: string) => Documents
) => {
  let pointer: Promise<P> | undefined
  let refreshed = false

  const fetchPointer = async () => {
    const fresh = parseKids<P>(await fetchText(key))
    if (!fresh) throw new Error(`KIDS_FORMAT: ${key}`)
    return fresh
  }

  /** Brings the newer files, whole, before the pointer names them: the next launch opens on them. */
  const refresh = async (current: P, language: string) => {
    if (refreshed) return
    refreshed = true
    // What an earlier launch read. This one goes on with its own files until it ends.
    for (const [folder, document] of documentsOf(current, language))
      await keepOnly(documentKey(folder, document)).catch(() => undefined)
    try {
      const newest = await fetchPointer()
      if (JSON.stringify(newest) === JSON.stringify(current)) return
      for (const [folder, document] of documentsOf(newest, language))
        await loadDocument(folder, document)
      await writeKept(key, JSON.stringify(newest))
    } catch {
      // No network: the copies of this device are read again at the next launch.
    }
  }

  return (language: string) => {
    pointer ??= (async () => {
      const text = await readKept(key)
      const kept = text ? parseKids<P>(text) : undefined
      if (kept) {
        setTimeout(() => void refresh(kept, language), REFRESH_AFTER)
        return kept
      }
      refreshed = true
      const fresh = await fetchPointer()
      await writeKept(key, JSON.stringify(fresh)).catch(() => undefined)
      return fresh
    })()
    // A failure is not kept: the next try asks again.
    pointer.catch(() => (pointer = undefined))
    return pointer
  }
}

const currentPointer = createPointer<KidsPointer>('catalog.json', (pointer, language) => {
  const words = wordsLanguage(pointer, language)
  return [
    ['index', pointer.index],
    [`titles/${words}`, pointer.texts[words].titles],
    [`stories/${words}`, pointer.texts[words].stories],
  ]
})

/** What a voice needs besides its sound, in one language. */
const tellingOf = ({ words, moods }: KidsAudioPointer, language: string): Documents => [
  ...(words?.[language] ? [[`words/${language}`, words[language]] as const] : []),
  ...(moods?.[language] ? [[`moods/${language}`, moods[language]] as const] : []),
]

/**
 * The voices have a pointer of their own: a story gets its voice without the pictures being built
 * again.
 */
const currentAudio = createPointer<KidsAudioPointer>('audio.json', (pointer, language) => [
  ['scores', pointer.scores],
  ...(pointer.voices[language] ? [[`voices/${language}`, pointer.voices[language]] as const] : []),
  ...tellingOf(pointer, language),
])

let index: Promise<KidsIndex> | undefined
const loadIndex = (document: KidsDocument) => {
  index ??= loadDocument<KidsIndex>('index', document).then(async loaded => {
    await openKidsFiles(loaded.files)
    return loaded
  })
  index.catch(() => (index = undefined))
  return index
}

/** What the path and the lists read. */
export const loadKidsCatalog = async (language: string) => {
  const current = await currentPointer(language)
  const words = wordsLanguage(current, language)
  const [loaded, titles] = await Promise.all([
    loadIndex(current.index),
    loadDocument<KidsTitles>(`titles/${words}`, current.texts[words].titles),
  ])
  return { index: loaded, titles }
}

/** What the stories and the people's cards read: one file for all of them, about 800 KB. */
export const loadKidsWords = async (language: string) => {
  const current = await currentPointer(language)
  const words = wordsLanguage(current, language)
  return loadDocument<KidsWords>(`stories/${words}`, current.texts[words].stories)
}

/** The languages with a voice. */
export const loadKidsToldLanguages = async (language: string) =>
  new Set(Object.keys((await currentAudio(language)).voices))

/** What the voice of a language reads, and the sounds and scores all the voices share (ADR-0137). */
export const loadKidsAudio = async (language: string) => {
  const audio = await currentAudio(language)
  const voices = audio.voices[language]
  if (!voices) return null
  const [{ stories }, { sounds, scores }] = await Promise.all([
    loadDocument<KidsVoices>(`voices/${language}`, voices),
    loadDocument<KidsScores>('scores', audio.scores),
  ])
  if (keepsFiles) {
    await openKidsSounds(voicePacksOf(language, { stories }, { sounds, scores }))
    // A story kept for a journey needs them too, and nobody will have asked for them by then.
    setTimeout(() => {
      for (const one of tellingOf(audio, language)) loadDocument(...one).catch(() => undefined)
    }, REFRESH_AFTER)
  }
  return { stories, sounds, scores, words: audio.words?.[language], moods: audio.moods?.[language] }
}

/** When the words of a language are said: only a story being told needs it. */
export const loadKidsSpokenWords = (language: string, document: KidsDocument) =>
  loadDocument<KidsSpokenWords>(`words/${language}`, document)

/** The moods a language is told in, for the face of the storyteller. */
export const loadKidsMoods = (language: string, document: KidsDocument) =>
  loadDocument<KidsMoods>(`moods/${language}`, document)

/** The small version of the path, 160 kB in all, so it is painted as soon as it opens. */
export const prefetchPath = () =>
  prefetchKids(Array.from({ length: SLICE_COUNT }, (_, slice) => slicePicture(slice, true)))
