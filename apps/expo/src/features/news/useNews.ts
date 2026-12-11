import { useAtomValue, useSetAtom } from 'jotai/react'
import app from '../../../package.json'
import { markNewsSeen, messageToOffer, unseenNews, visibleNews } from './newsLogic'
import { newsBaselineAtom, newsEntriesAtom, seenNewsAtom } from './newsStore'
import type { NewsEntry } from './newsTypes'

/** The entries this app version shows, newest first. */
export const useNews = () => visibleNews(useAtomValue(newsEntriesAtom), app.version)

/** What is new to this reader: the green dot on « … » and the count on the page's row. */
export const useUnseenNews = () => {
  const entries = useNews()
  const seen = useAtomValue(seenNewsAtom)
  const baseline = useAtomValue(newsBaselineAtom)
  return unseenNews(entries, seen, baseline)
}

/** The latest message, while this reader has not seen it. */
export const useMessageToOffer = () => {
  const entries = useNews()
  const seen = useAtomValue(seenNewsAtom)
  const baseline = useAtomValue(newsBaselineAtom)
  return messageToOffer(entries, seen, baseline)
}

export const useMarkNewsSeen = () => {
  const setSeen = useSetAtom(seenNewsAtom)
  return (entries: NewsEntry[]) => setSeen(seen => markNewsSeen(seen, entries))
}
