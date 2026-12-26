import { useAtom } from 'jotai/react'
import atomWithAsyncStorage from '~helpers/atomWithAsyncStorage'
import type { KidsCatalog, KidsSeries, KidsStory } from './kidsCatalog'

/** The stories read to their last page on this device, by id. */
const readStoriesAtom = atomWithAsyncStorage<string[]>('kidsReadStories', [], {
  // Two pages open in the browser: neither forgets what was read in the other.
  mergeFromOtherPages: (written, current) =>
    written.length ? Array.from(new Set([...written, ...current])) : written,
})

export function useKidsProgress() {
  const [ids, setIds] = useAtom(readStoriesAtom)
  const read = new Set(ids)
  const isRead = (story: KidsStory) => read.has(story.id)
  return {
    isRead,
    readCount: (series: KidsSeries) => series.stories.filter(isRead).length,
    /** Where the reader is: the first story still to read. */
    nextStory: (catalog: KidsCatalog) =>
      catalog.stories.find(story => !isRead(story)) ?? catalog.stories[0],
    markRead: (story: KidsStory) =>
      setIds(current => (current.includes(story.id) ? current : [...current, story.id])),
  }
}
