import { useEffect, useRef } from 'react'
import { trackAnalyticsEvent } from '~helpers/analytics'
import type { AnalyticsEvents } from '~helpers/analyticsCore'
import type { KidsStory } from './kidsCatalog'

type Closed = AnalyticsEvents['kids_story_closed']

/** One reading of a story, from its opening to its closing: how far the reader went. */
export const createKidsStoryVisit = ({
  story,
  again,
  now,
  track,
}: {
  story: KidsStory
  /** Whether it had been read to its end before. */
  again: boolean
  now: () => number
  track: (parameters: Closed) => void
}) => {
  const openedAt = now()
  // The page after the last one asks the question: whoever sees it has read the story.
  let furthest = 0
  let closed = false
  return {
    seen: (page: number) => {
      furthest = Math.max(furthest, page)
    },
    close: (book: boolean) => {
      if (closed) return
      closed = true
      track({
        story: story.id,
        series: story.series.key,
        seen: Math.min(furthest + 1, story.pages),
        total: story.pages,
        completed: furthest >= story.pages,
        again,
        book,
        seconds: Math.round((now() - openedAt) / 1000),
      })
    },
  }
}

/** Measures the reading of one story; the component that calls it lives as long as the story. */
export const useKidsStoryVisit = ({
  story,
  page,
  again,
  book,
}: {
  story: KidsStory
  page: number
  again: boolean
  /** Whether it is read lying open, in landscape. */
  book: boolean
}) => {
  const visit = useRef<ReturnType<typeof createKidsStoryVisit> | null>(null)
  const lastBook = useRef(book)
  useEffect(() => {
    void trackAnalyticsEvent('kids_story_opened', {
      story: story.id,
      series: story.series.key,
      again,
    })
    const opened = createKidsStoryVisit({
      story,
      again,
      now: Date.now,
      track: parameters => void trackAnalyticsEvent('kids_story_closed', parameters),
    })
    visit.current = opened
    return () => opened.close(lastBook.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    lastBook.current = book
    visit.current?.seen(page)
  }, [page, book])
}
