import type { EntitySlice } from '~common/types'

type Route = { pathname: string; params: Record<string, string> }
type Location = { planId: string; readingSliceId: string; entitySliceId: string }

const range = (start: number, end: number) =>
  Array.from({ length: end - start + 1 }, (_, index) => start + index)

/** "1|4-5" is Genesis 4 to 5; the reader opens on the first chapter and stays within them. */
const getChaptersRoute = (chapters: string): Route | undefined => {
  const match = /^(\d+)\|(\d+)(?:-(\d+))?$/.exec(chapters)
  if (!match) return undefined
  const [, book, start, end = start] = match
  if (Number(end) < Number(start)) return undefined

  return { pathname: '/bible-view', params: { book, chapter: start, planEndChapter: end } }
}

/** "13|1:1-4" is 1 Chronicles 1:1-4; the reader opens focused on these verses. */
const getVersesRoute = (verses: string): Route | undefined => {
  const match = /^(\d+)\|(\d+):(\d+)(?:-(\d+))?$/.exec(verses)
  if (!match) return undefined
  const [, book, chapter, start, end = start] = match
  if (Number(end) < Number(start)) return undefined

  return {
    pathname: '/bible-view',
    params: {
      book,
      chapter,
      verse: start,
      focusVerses: JSON.stringify(range(Number(start), Number(end))),
      contextDisplayMode: 'focused',
      planEndChapter: chapter,
    },
  }
}

/** A passage keeps its place in the plan, so that the reader can lead on to what follows. */
const withLocation = (route: Route | undefined, location: Location): Route | undefined =>
  route && { ...route, params: { ...route.params, ...location } }

/** The Bible of the plan, when it has one; otherwise the reader opens in the default Bible. */
const withVersion = (route: Route | undefined, version?: string): Route | undefined =>
  route && version ? { ...route, params: { ...route.params, version } } : route

/** A passage opens the Bible reader in plan mode; a text, an image or a video has its own page. */
export const getPlanEntityRoute = ({
  slice,
  version,
  ...location
}: Location & { slice: EntitySlice; version?: string }): Route | undefined => {
  switch (slice.type) {
    case 'Chapter':
      return withVersion(withLocation(getChaptersRoute(slice.chapters), location), version)
    case 'Verse':
      return withVersion(withLocation(getVersesRoute(slice.verses), location), version)
    case 'Text':
    case 'Image':
    case 'Video':
      return { pathname: '/plan-entity', params: location }
    default:
      return undefined
  }
}
