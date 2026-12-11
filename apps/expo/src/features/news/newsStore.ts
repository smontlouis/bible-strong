import { atom } from 'jotai/vanilla'
import atomWithAsyncStorage from '~helpers/atomWithAsyncStorage'
import type { SeenNews } from './newsLogic'
import type { NewsEntry } from './newsTypes'

/** The entries downloaded so far, kept for the page offline. */
export const newsEntriesAtom = atomWithAsyncStorage<NewsEntry[]>('newsEntries', [])

/** The latest `updatedAt` downloaded: the next start asks only for what changed since. */
export const newsSyncedAtAtom = atomWithAsyncStorage<number>('newsSyncedAt', 0)

export const seenNewsAtom = atomWithAsyncStorage<SeenNews>('seenNews', {})

/** Where this device starts counting news (see `newsBaseline`); null until the first start. */
export const newsBaselineAtom = atomWithAsyncStorage<number | null>('newsBaseline', null)

/** The message shown whole, by id. */
export const openNewsMessageAtom = atom<string | null>(null)
