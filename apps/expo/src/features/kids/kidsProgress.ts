import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { storage } from '~helpers/storage'
import { readKidsStory } from '~redux/modules/kids'
import type { RootState } from '~redux/modules/reducer'
import type { KidsCatalog, KidsSeries, KidsStory } from './kidsCatalog'

/** The stories read to their last page, which follow the reader's account. */
export function useKidsProgress() {
  const read = useSelector((state: RootState) => state.kids.read)
  const dispatch = useDispatch()
  const isRead = (story: KidsStory) => read[story.id] !== undefined
  return {
    isRead,
    readCount: (series: KidsSeries) => series.stories.filter(isRead).length,
    /** Where the reader is: the first story still to read. */
    nextStory: (catalog: KidsCatalog) =>
      catalog.stories.find(story => !isRead(story)) ?? catalog.stories[0],
    markRead: (story: KidsStory) => dispatch(readKidsStory({ id: story.id, readAt: Date.now() })),
  }
}

/**
 * Before the account held them, the test versions kept the stories read in a list of their own,
 * by id. To remove once the test phones have opened a version that has this.
 */
const FORMER_LIST = 'kidsReadStories'

export const useFormerKidsProgress = () => {
  const dispatch = useDispatch()
  useEffect(() => {
    const list = storage.getString(FORMER_LIST)
    if (!list) return
    storage.remove(FORMER_LIST)
    const ids: string[] = JSON.parse(list)
    ids.forEach(id => dispatch(readKidsStory({ id, readAt: Date.now() })))
  }, [dispatch])
}
