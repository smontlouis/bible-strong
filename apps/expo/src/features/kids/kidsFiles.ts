import NetInfo from '@react-native-community/netinfo'
import { Image } from 'expo-image'
import { getDefaultStore, useAtomValue } from 'jotai'
import { useSyncExternalStore } from 'react'

import { trackAnalyticsEvent } from '~helpers/analytics'
import atomWithAsyncStorage from '~helpers/atomWithAsyncStorage'
import { isOfflineModeForced } from '~helpers/runtimeConfig'

import { kidsMedia } from './kidsConfig'
import { BASE_PACK, fileKey, packsOf, type KidsFiles, type KidsPack } from './kidsFormat'
import {
  downloadFile,
  keepsFiles,
  listKept,
  localUri,
  removeAllFiles,
  removeFile,
} from './kidsStorage'

/**
 * The pictures of the section: where each one is, on this device or on the media host, and the
 * downloads that bring them here. A series is downloaded alone or with all the others; the path,
 * the covers and the portraits come by themselves on Wi-Fi, so the section opens without a network.
 */
type KidsDownloads = {
  /** The series the reader asked to keep. */
  series: string[]
  /** All of them, those to come included. */
  all: boolean
  /** Whether the path and the covers are kept without being asked: not once all was removed. */
  base: boolean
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
let kept = new Set<string>()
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
  names.reduce((sum, name) => (kept.has(name) ? sum + files[name][1] : sum), 0)

const statusOf = (pack: KidsPack): KidsPackStatus => ({
  done: pack.names.filter(name => kept.has(name)).length,
  total: pack.names.length,
  bytes: pack.bytes,
  keptBytes: keptBytes(pack.names),
})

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
  if (kept.has(name) && !shownFromAfar.has(name)) return localUri(key)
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
    const file = kept.has(name) ? undefined : files[name]
    return file ? [kidsMedia(fileKey(name, file[0]))] : []
  })
  if (away.length) void Image.prefetch(away, 'disk')
}

// Removing moves to a new generation: a run of an older one stops, and records nothing more.
let generation = 0
let running: Promise<void> = Promise.resolve()

const CONCURRENT_DOWNLOADS = 4
/** Failures in a row after which the network is taken for lost. */
const GIVE_UP_AFTER = 6

const wantedPacks = async () => {
  const { series, all, base } = getDefaultStore().get(downloadsAtom)
  const known = Object.keys(packs).filter(key => key !== BASE_PACK)
  const asked = all ? known : series.filter(key => packs[key])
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
    const queue = packs[pack].names.filter(name => !kept.has(name))
    if (!queue.length) continue
    tell({ active: pack, failed: false })
    const worker = async () => {
      for (let name = queue.shift(); name; name = queue.shift()) {
        if (mine !== generation || inARow >= GIVE_UP_AFTER) return
        try {
          const [hash, bytes] = files[name]
          await downloadFile(fileKey(name, hash), bytes)
          if (mine !== generation) return
          kept.add(name)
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
  tell({ active: undefined, failed })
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
  const listed = await listKept()
  files = index
  packs = packsOf(index)
  kept = new Set(listed.filter(([name, hash]) => index[name]?.[0] === hash).map(([name]) => name))
  tell({
    packs: Object.fromEntries(Object.entries(packs).map(([key, pack]) => [key, statusOf(pack)])),
  })
  // A picture painted again has a new name: the older file goes.
  for (const [name, hash] of listed)
    if (index[name]?.[0] !== hash) await removeFile(fileKey(name, hash))
}

const setDownloads = (change: (current: KidsDownloads) => KidsDownloads) =>
  getDefaultStore().set(downloadsAtom, change)

/** What the reader asks for: a download that goes on is not asked again. */
const countKept = (series: string) => {
  const { all, series: asked } = getDefaultStore().get(downloadsAtom)
  if (!all && !asked.includes(series)) void trackAnalyticsEvent('kids_pictures_kept', { series })
}

export const keepSeries = (key: string) => {
  countKept(key)
  setDownloads(current => ({
    ...current,
    base: true,
    series: current.series.includes(key) ? current.series : [...current.series, key],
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
  kept = new Set([...kept].filter(name => !names.includes(name)))
  tell({
    active: undefined,
    failed: false,
    packs: Object.fromEntries(Object.entries(packs).map(([key, pack]) => [key, statusOf(pack)])),
  })
}

/** Removes files once the downloads under way have stopped, and before the next ones start. */
const removeAfterRun = (remove: () => Promise<unknown>) => {
  const removal = running.then(remove).then(() => undefined)
  running = removal.catch(() => undefined)
  return removal
}

/** Stops the download of a series, or removes it from the device. */
export const removeSeries = async (key: string) => {
  generation += 1
  setDownloads(current => ({
    ...current,
    // One out of all of them: the others stay asked for.
    series: (current.all ? Object.keys(packs) : current.series).filter(
      other => other !== key && other !== BASE_PACK
    ),
    all: false,
  }))
  const names = packs[key]?.names ?? []
  forget(names)
  // All of them: one that was on its way has come since, and nothing says it is here.
  await removeAfterRun(() =>
    Promise.all(names.map(name => removeFile(fileKey(name, files[name][0]))))
  )
  void syncKidsFiles()
}

export const removeAllSeries = async () => {
  generation += 1
  setDownloads(() => ({ series: [], all: false, base: false }))
  forget(Object.keys(files))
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

/** One series, for its own button. */
export const useSeriesDownload = (key: string): KidsDownload => {
  const current = useStatus()
  const { series, all } = useAtomValue(downloadsAtom)
  return downloadOf(current.packs[key] ?? NOTHING, all || series.includes(key), current)
}

/** All of them with the path and the covers, for the page of the app's downloads. */
export const useAllDownloads = (): KidsDownload => {
  const current = useStatus()
  const { all } = useAtomValue(downloadsAtom)
  const total = Object.values(current.packs).reduce(
    (sum, pack) => ({
      done: sum.done + pack.done,
      total: sum.total + pack.total,
      bytes: sum.bytes + pack.bytes,
      keptBytes: sum.keptBytes + pack.keptBytes,
    }),
    NOTHING
  )
  return downloadOf(total, all, current)
}
