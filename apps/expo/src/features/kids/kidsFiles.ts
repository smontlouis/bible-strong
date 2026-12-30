import NetInfo from '@react-native-community/netinfo'
import { Image } from 'expo-image'
import { getDefaultStore, useAtomValue } from 'jotai'
import { useSyncExternalStore } from 'react'

import { trackAnalyticsEvent } from '~helpers/analytics'
import atomWithAsyncStorage from '~helpers/atomWithAsyncStorage'
import { isOfflineModeForced } from '~helpers/runtimeConfig'

import { kidsMedia } from './kidsConfig'
import {
  BASE_PACK,
  fileKey,
  isSound,
  isVoicePack,
  lightName,
  packsOf,
  seriesOfVoices,
  type KidsFile,
  type KidsFiles,
  type KidsPack,
} from './kidsFormat'
import {
  downloadFile,
  keepsFiles,
  listKept,
  localUri,
  removeAllFiles,
  removeFile,
  soundBytes,
  trimHeard,
} from './kidsStorage'
import type { SoundFiles } from './listen/score'
import { downloading, isOffline, isSlow } from './listen/speed'

/**
 * The pictures and sounds of the section: where each one is, on this device or on the media host,
 * and the downloads that bring them here. The pictures of a series are downloaded alone or with all
 * the others; the path, the covers and the portraits come by themselves on Wi-Fi, so the section
 * opens without a network. Its voices, far heavier, come only with the series itself, in the
 * reader's language.
 */
type KidsDownloads = {
  /** The series the reader asked to keep. */
  series: string[]
  /** All of them, those to come included. */
  all: boolean
  /** Whether the path and the covers are kept without being asked: not once all was removed. */
  base: boolean
  /** The voices to keep, by their packs: with the series, never with all of them. */
  voices?: string[]
}

const downloadsAtom = atomWithAsyncStorage<KidsDownloads>('kidsDownloads', {
  series: [],
  all: false,
  base: true,
})

export type KidsPackStatus = {
  done: number
  total: number
  bytes: number
  keptBytes: number
}
type Status = {
  packs: Record<string, KidsPackStatus>
  /** The series coming now, or the base. */
  active?: string
  /** The last run left pictures behind: it goes on with the network, or by hand. */
  failed: boolean
}

let files: KidsFiles = {}
let packs: Record<string, KidsPack> = {}
/** What is on this device, by name, with the hash it has here. */
let kept = new Map<string, string>()
let listing: Promise<[string, string][]> | undefined
const isHere = (name: string) => !!files[name] && kept.get(name) === files[name][0]
let status: Status = { packs: {}, failed: false }
/** Counts the returns of the network, for the pictures that could not come. */
let returns = 0

const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
const tell = (change: Partial<Status> = {}) => {
  status = { ...status, ...change }
  listeners.forEach(listener => listener())
}

const keptBytes = (names: string[]) =>
  names.reduce((sum, name) => (isHere(name) ? sum + files[name][1] : sum), 0)

const statusOf = (pack: KidsPack): KidsPackStatus => ({
  done: pack.names.filter(isHere).length,
  total: pack.names.length,
  bytes: pack.bytes,
  keptBytes: keptBytes(pack.names),
})
const allStatuses = () =>
  Object.fromEntries(Object.entries(packs).map(([key, pack]) => [key, statusOf(pack)]))

/**
 * The pictures already shown from the media host. They stay there until the app closes: one that
 * changed address as its copy arrives would blink under the reader's eyes.
 */
const shownFromAfar = new Set<string>()

/** Where a picture is; nothing until the index says which pictures there are. */
export const kidsUri = (name: string | undefined) => {
  const file = name ? files[name] : undefined
  if (!name || !file) return undefined
  const key = fileKey(name, file[0])
  if (isHere(name) && !shownFromAfar.has(name)) return localUri(key)
  shownFromAfar.add(name)
  return kidsMedia(key)
}

const FIRST_RETRY = 8_000
const LAST_RETRY = 120_000
let retry: ReturnType<typeof setTimeout> | undefined
let retryAfter = FIRST_RETRY

/**
 * A picture that could not come from the media host may have its copy here by now. Else it is
 * asked again, less and less often: a phone can take a dead network for a live one, and then
 * never says that it came back.
 */
export const pictureFailed = (name: string) => {
  shownFromAfar.delete(name)
  tell()
  if (retry) return
  retry = setTimeout(() => {
    retry = undefined
    returns += 1
    tell()
  }, retryAfter)
  retryAfter = Math.min(retryAfter * 2, LAST_RETRY)
}

export const useKidsUri = (name: string | undefined) =>
  useSyncExternalStore(
    subscribe,
    () => kidsUri(name),
    () => kidsUri(name)
  )

/** The blurred preview of a picture, about thirty characters drawn at once. */
export const previewOf = (name: string): { thumbhash: string } | undefined => {
  const thumbhash = files[name]?.[2]
  return thumbhash ? { thumbhash } : undefined
}

/** How many times the network came back since the app opened. */
export const useNetworkReturns = () =>
  useSyncExternalStore(
    subscribe,
    () => returns,
    () => 0
  )

/** Brings pictures to the disk of the images, ahead of the page that shows them. */
export const prefetchKids = (names: string[]) => {
  const away = names.flatMap(name => {
    const file = isHere(name) ? undefined : files[name]
    return file ? [kidsMedia(fileKey(name, file[0]))] : []
  })
  if (away.length) void Image.prefetch(away, 'disk')
}

/** The files on their way: two who want the same one share it. */
const coming = new Map<string, Promise<void>>()
const bring = (name: string, [hash, bytes]: KidsFile) => {
  const key = fileKey(name, hash)
  let one = coming.get(key)
  if (!one) {
    const ended = downloading()
    one = Promise.resolve(downloadFile(key, bytes))
      .then(
        () => ended(bytes),
        error => {
          ended(0)
          throw error
        }
      )
      .finally(() => coming.delete(key))
    coming.set(key, one)
  }
  return one
}

/** The sounds last played from this device. */
const playedHere = new Set<string>()
const playHere = (name: string, key: string) => {
  playedHere.add(name)
  return localUri(key)
}

/** The usual version, or the light one on a slow network; without one, whichever is here. */
const chooseVersion = (
  name: string,
  { file, light }: SoundFiles,
  again: boolean
): [name: string, file: KidsFile] => {
  if (!light || kept.get(name) === file[0]) return [name, file]
  const lighter = lightName(name)
  const isLightHere = kept.get(lighter) === light[0]
  return isSlow() || (isLightHere && (again || isOffline())) ? [lighter, light] : [name, file]
}

/**
 * Where a sound is. One that is not on this device is brought there first, whole, then heard: it
 * comes back in other stories, and plays without a network the next time. `streamed` leaves it on
 * the media host, for a voice of several minutes that must not be waited for. `again`: what was
 * given before did not play.
 */
export const soundSource = (
  sound: string,
  versions: SoundFiles,
  { streamed, again = false }: { streamed?: boolean; again?: boolean } = {}
): string | Promise<string> => {
  if (again) void soundFailed(sound)
  const [name, file] = chooseVersion(sound, versions, again)
  playedHere.delete(sound)
  playedHere.delete(lightName(sound))
  const key = fileKey(name, file[0])
  if (kept.get(name) === file[0]) return playHere(name, key)
  if (!keepsFiles || streamed) return kidsMedia(key)
  return bring(name, file).then(
    () => {
      const older = kept.get(name)
      if (older && older !== file[0]) void removeFile(fileKey(name, older))
      kept.set(name, file[0])
      return playHere(name, key)
    },
    // A device out of room still hears it.
    () => kidsMedia(key)
  )
}

/** A sound that would not play here: its copy may be damaged, and is brought again. */
const soundFailed = async (sound: string) => {
  const name = [sound, lightName(sound)].find(one => playedHere.has(one))
  const hash = name && kept.get(name)
  if (!hash) return
  kept.delete(name)
  tell({ packs: allStatuses() })
  await removeFile(fileKey(name, hash)).catch(() => undefined)
}

// Removing moves to a new generation: a run of an older one stops, and records nothing more.
let generation = 0
let running: Promise<void> = Promise.resolve()

const CONCURRENT_DOWNLOADS = 4
/** Failures in a row after which the network is taken for lost. */
const GIVE_UP_AFTER = 6

const pictureSeries = () => Object.keys(packs).filter(key => key !== BASE_PACK && !isVoicePack(key))

const wantedPacks = async () => {
  const { series, all, base, voices = [] } = getDefaultStore().get(downloadsAtom)
  const asked = [
    ...(all ? pictureSeries() : series.filter(key => packs[key])),
    // Those of another language wait for the reader to come back to it.
    ...voices.filter(key => packs[key]),
  ]
  if (asked.length) return [BASE_PACK, ...asked]
  if (!base) return []
  // Unasked, only where it costs the reader nothing.
  const { type } = await NetInfo.fetch()
  return type === 'wifi' || type === 'ethernet' ? [BASE_PACK] : []
}

const run = async () => {
  const mine = generation
  if (isOfflineModeForced) return
  const wanted = await wantedPacks()
  let inARow = 0
  let failed = false
  for (const pack of wanted) {
    const queue = packs[pack].names.filter(name => !isHere(name))
    if (!queue.length) continue
    tell({ active: pack, failed: false, packs: allStatuses() })
    const worker = async () => {
      for (let name = queue.shift(); name; name = queue.shift()) {
        if (mine !== generation || inARow >= GIVE_UP_AFTER) return
        try {
          const file = files[name]
          await bring(name, file)
          if (mine !== generation) return
          kept.set(name, file[0])
          inARow = 0
          tell({ packs: { ...status.packs, [pack]: statusOf(packs[pack]) } })
        } catch {
          failed = true
          inARow += 1
        }
      }
    }
    await Promise.all(Array.from({ length: CONCURRENT_DOWNLOADS }, worker))
    if (mine !== generation) return
    if (inARow >= GIVE_UP_AFTER) break
  }
  tell({ active: undefined, failed, packs: allStatuses() })
}

/** Brings what is wanted and not here yet. One run at a time, and a run asked twice is one. */
let waiting = false
export const syncKidsFiles = () => {
  if (!keepsFiles || waiting) return running
  waiting = true
  running = running.then(() => {
    waiting = false
    return run().catch(() => tell({ active: undefined, failed: true }))
  })
  return running
}

/** The index of this launch: which pictures there are, and which of them are already here. */
export const openKidsFiles = async (index: KidsFiles) => {
  listing = trimHeard()
    .catch(() => undefined)
    .then(listKept)
  const listed = await listing
  const current = ([name, hash]: [string, string]) => isSound(name) || index[name]?.[0] === hash
  files = { ...soundsOf(files), ...index }
  packs = { ...voicesOf(packs), ...packsOf(index) }
  kept = new Map([...soundsKept(), ...listed.filter(current)])
  tell({ packs: allStatuses() })
  // A picture painted again has a new name: the older file goes.
  for (const one of listed) if (!current(one)) await removeFile(fileKey(...one))
}
const only = <T>(record: Record<string, T>, keeps: (key: string) => boolean) =>
  Object.fromEntries(Object.entries(record).filter(([key]) => keeps(key)))
const soundsOf = (all: KidsFiles) => only(all, isSound)
const voicesOf = (all: Record<string, KidsPack>) => only(all, isVoicePack)
const soundsKept = () => [...kept].filter(([name]) => isSound(name))

/** The voices of a language and all the sounds, once their index is read. */
export const openKidsSounds = async (index: {
  files: KidsFiles
  packs: Record<string, KidsPack>
}) => {
  // The section may still be opening.
  for (const [name, hash] of (await listing) ?? [])
    if (isSound(name) && !kept.has(name)) kept.set(name, hash)
  files = { ...files, ...index.files }
  packs = { ...packs, ...index.packs }
  // A voice read again has a new name: the older file goes.
  for (const [name, [hash]] of Object.entries(index.files)) {
    const older = kept.get(name)
    if (!older || older === hash) continue
    kept.delete(name)
    await removeFile(fileKey(name, older))
  }
  tell({ packs: allStatuses() })
  const { voices = [] } = getDefaultStore().get(downloadsAtom)
  if (voices.some(key => index.packs[key])) void syncKidsFiles()
}

const setDownloads = (change: (current: KidsDownloads) => KidsDownloads) =>
  getDefaultStore().set(downloadsAtom, change)

/** What the reader asks for: a download that goes on is not asked again. */
const countKept = (series: string) => {
  const { all, series: asked } = getDefaultStore().get(downloadsAtom)
  if (!all && !asked.includes(series)) void trackAnalyticsEvent('kids_pictures_kept', { series })
}

/** Keeps the pictures of a series, and its voices when there are some to keep. */
export const keepSeries = (key: string, voices?: string) => {
  countKept(key)
  setDownloads(current => ({
    ...current,
    base: true,
    series: current.series.includes(key) ? current.series : [...current.series, key],
    voices: [...new Set([...(current.voices ?? []), ...(voices ? [voices] : [])])],
  }))
  return syncKidsFiles()
}

export const keepAllSeries = () => {
  countKept('all')
  setDownloads(current => ({ ...current, base: true, all: true }))
  return syncKidsFiles()
}

const forget = (names: string[]) => {
  // The pages show the pictures of the media host again before the files go.
  const gone = new Set(names)
  kept = new Map([...kept].filter(([name]) => !gone.has(name)))
  tell({
    active: undefined,
    failed: false,
    packs: allStatuses(),
  })
}

/** Removes files once the downloads under way have stopped, and before the next ones start. */
const removeAfterRun = (remove: () => Promise<unknown>) => {
  const removal = running.then(remove).then(() => undefined)
  running = removal.catch(() => undefined)
  return removal
}

/** The voices of a series in every language, with the pages heard, and the sounds only they used. */
const voiceFiles = (key: string): [name: string, hash: string][] => {
  const { voices = [] } = getDefaultStore().get(downloadsAtom)
  const others = voices.filter(voice => seriesOfVoices(voice) !== key)
  const mine = Object.keys(packs).filter(pack => isVoicePack(pack) && seriesOfVoices(pack) === key)
  // What the voices of another language use is not known until it is read.
  const used = others.every(voice => packs[voice])
    ? new Set(others.flatMap(voice => packs[voice].names))
    : undefined
  const isVoice = new RegExp(`^l/[a-z]{2}/(low/)?${key}-\\d+(-\\d+)?$`)
  const names = new Set(mine.flatMap(pack => packs[pack].names))
  return [
    ...[...names]
      .filter(name => name.startsWith('l/') || (used && !used.has(name)))
      // With the light version it may have been heard in.
      .flatMap(name => [name, lightName(name)])
      .flatMap((name): [string, string][] => (files[name] ? [[name, files[name][0]]] : [])),
    ...[...kept].filter(([name]) => isVoice.test(name)),
  ]
}

const remove = async (gone: [name: string, hash: string][]) => {
  forget(gone.map(([name]) => name))
  await removeAfterRun(() => Promise.all(gone.map(one => removeFile(fileKey(...one)))))
  void syncKidsFiles()
}
const withoutVoices = ({ voices = [] }: KidsDownloads, key: string) =>
  voices.filter(voice => seriesOfVoices(voice) !== key)

/** Stops the download of a series, or removes it from the device. */
export const removeSeries = (key: string) => {
  generation += 1
  const pictures = packs[key]?.names ?? []
  // All of them: one that was on its way has come since, and nothing says it is here.
  const gone = [
    ...pictures.map((name): [string, string] => [name, files[name][0]]),
    ...voiceFiles(key),
  ]
  setDownloads(current => ({
    ...current,
    // One out of all of them: the others stay asked for.
    series: (current.all ? pictureSeries() : current.series).filter(other => other !== key),
    all: false,
    voices: withoutVoices(current, key),
  }))
  return remove(gone)
}

/** Stops the voices of a series on their way, and leaves its pictures. */
export const removeVoices = (key: string) => {
  generation += 1
  const gone = voiceFiles(key)
  setDownloads(current => ({ ...current, voices: withoutVoices(current, key) }))
  return remove(gone)
}

/** What the voices and the sounds take on this device, asked for ahead or heard. */
export const keptSoundBytes = soundBytes

export const removeAllSeries = async () => {
  generation += 1
  setDownloads(() => ({ series: [], all: false, base: false }))
  forget([...kept.keys()])
  await removeAfterRun(removeAllFiles)
}

/** The network is back: the pictures that failed are asked again, and a download goes on. */
export const networkReturned = () => {
  clearTimeout(retry)
  retry = undefined
  retryAfter = FIRST_RETRY
  returns += 1
  tell()
  void syncKidsFiles()
}

/** A picture asked again came: the next failure is asked again soon. */
export const pictureCame = () => {
  retryAfter = FIRST_RETRY
}

const useStatus = () =>
  useSyncExternalStore(
    subscribe,
    () => status,
    () => status
  )

export type KidsDownload = KidsPackStatus & {
  asked: boolean
  /** The pictures are here, and there are voices to keep with them. */
  voicesOnly?: boolean
  /** Coming now, or next in line. */
  state: 'away' | 'coming' | 'paused' | 'here'
}

const downloadOf = (pack: KidsPackStatus, asked: boolean, current: Status): KidsDownload => ({
  ...pack,
  asked,
  state:
    pack.total > 0 && pack.done === pack.total
      ? 'here'
      : !asked
        ? 'away'
        : current.failed || !current.active
          ? 'paused'
          : 'coming',
})

const NOTHING: KidsPackStatus = { done: 0, total: 0, bytes: 0, keptBytes: 0 }

const added = (packs: KidsPackStatus[]) =>
  packs.reduce(
    (sum, pack) => ({
      done: sum.done + pack.done,
      total: sum.total + pack.total,
      bytes: sum.bytes + pack.bytes,
      keptBytes: sum.keptBytes + pack.keptBytes,
    }),
    NOTHING
  )

/** One series, for its own button: its pictures, and its voices where there are some. */
export const useSeriesDownload = (key: string, voicesKey?: string): KidsDownload => {
  const current = useStatus()
  const { series, all, voices = [] } = useAtomValue(downloadsAtom)
  const pictures = downloadOf(current.packs[key] ?? NOTHING, all || series.includes(key), current)
  const told = voicesKey ? current.packs[voicesKey] : undefined
  if (!voicesKey || !told) return pictures
  const asked = voices.includes(voicesKey)
  // On their way without the voices, asked with all the others: they come first.
  if (!asked && pictures.asked && pictures.state !== 'here') return pictures
  return {
    ...downloadOf(added([pictures, told]), asked, current),
    voicesOnly: pictures.state === 'here',
  }
}

/** The pictures of all of them with the path and the covers, for the page of the app's downloads. */
export const useAllDownloads = (): KidsDownload => {
  const current = useStatus()
  const { all } = useAtomValue(downloadsAtom)
  const total = added(
    Object.entries(current.packs).flatMap(([key, pack]) => (isVoicePack(key) ? [] : [pack]))
  )
  return downloadOf(total, all, current)
}
