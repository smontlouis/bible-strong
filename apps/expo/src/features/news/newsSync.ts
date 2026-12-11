import { getDefaultStore } from 'jotai/vanilla'
import { collection, firebaseDb, getDocs, limit, orderBy, query, where } from '~helpers/firebase'
import { readNewsEntry } from './newsLogic'
import { newsEntriesAtom, newsSyncedAtAtom } from './newsStore'
import type { NewsEntry } from './newsTypes'

const PAGE = 300

/** Downloads the entries published or changed since the last start, and keeps them. */
export async function syncNews(store = getDefaultStore()) {
  // The publication gives each entry its own `updatedAt`, so pages never split a tie.
  while ((await syncPage(store)) === PAGE);
}

async function syncPage(store: ReturnType<typeof getDefaultStore>) {
  const since = store.get(newsSyncedAtAtom)
  const snapshot = await getDocs(
    query(
      collection(firebaseDb, 'news'),
      where('updatedAt', '>', since),
      orderBy('updatedAt', 'asc'),
      limit(PAGE)
    )
  )
  const fresh: NewsEntry[] = []
  let syncedAt = since
  snapshot.forEach((document: { id: string; data: () => unknown }) => {
    const data = document.data() as { updatedAt?: unknown }
    if (typeof data.updatedAt === 'number') syncedAt = Math.max(syncedAt, data.updatedAt)
    const entry = readNewsEntry(document.id, data)
    if (entry) fresh.push(entry)
  })
  if (syncedAt === since) return 0
  const ids = new Set(fresh.map(entry => entry.id))
  store.set(newsEntriesAtom, [
    ...store.get(newsEntriesAtom).filter(entry => !ids.has(entry.id)),
    ...fresh,
  ])
  store.set(newsSyncedAtAtom, syncedAt)
  return snapshot.size as number
}
