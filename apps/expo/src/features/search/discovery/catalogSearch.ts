import { COMMENTARY_CATALOG } from '@bible-strong/resource-catalog/commentaries'
import type { TimelineSection } from '~features/timeline/types'
import type { TabItem } from '~state/tabs'
import type { PassageMediaVideo } from '~features/bible/passageMedia'
import { PASSAGE_MEDIA_PLAYER_PATH } from '~features/passageMediaLibrary/routes'
import type { CatalogScope } from './catalogScopes'
import { matchesQuery } from '../shared/matchesQuery'

type TabWithoutId<T> = T extends TabItem ? Omit<T, 'id'> : never
/** The tab a result opens, before it gets an id. */
export type CatalogTab = TabWithoutId<TabItem>

export type CatalogPicture =
  | { kind: 'entity'; uniqueName: string; category: string; type: string }
  | { kind: 'video'; uri: string; blurhash?: string }

/** A page that has no tab of its own. */
export type CatalogRoute = { pathname: string; params: Record<string, string> }

export type CatalogResult = {
  id: string
  title: string
  subtitle?: string
  /** `passages`: a Book introduction (ADR-0121), listed with the Bible references. */
  type: CatalogScope | 'passages'
  /** How a person or a place was found: its whole name, a part of it, or its description. */
  match?: 'exact' | 'name' | 'description'
  picture?: CatalogPicture
} & ({ tab: CatalogTab; route?: undefined } | { route: CatalogRoute; tab?: undefined })

export function searchVideos(
  videos: readonly PassageMediaVideo[],
  query: string,
  formatDuration: (seconds: number) => string
): CatalogResult[] {
  return videos
    .filter(video => matchesQuery(query, video.title))
    .map(video => ({
      id: `video:${video.workId}`,
      type: 'video',
      title: video.title,
      subtitle: `BibleProject · ${formatDuration(video.durationSeconds)}`,
      picture: { kind: 'video', uri: video.thumbnailUrl, blurhash: video.blurHash },
      route: { pathname: PASSAGE_MEDIA_PLAYER_PATH, params: { workId: video.workId } },
    }))
}

export function searchCommentaries(query: string, language: string): CatalogResult[] {
  return COMMENTARY_CATALOG.filter(entry =>
    matchesQuery(query, entry.title, entry.author, entry.shortName)
  ).flatMap(entry =>
    [...entry.languages]
      .sort((a, b) => Number(b === language) - Number(a === language))
      .map(lang => ({
        id: `commentary:${entry.id}:${lang}`,
        title: entry.title,
        subtitle: `${entry.author} · ${lang.toUpperCase()}`,
        type: 'commentary' as const,
        tab: {
          type: 'commentary-resource' as const,
          title: entry.shortName,
          isRemovable: true,
          data: { projectionId: `${entry.id}:${lang}`, book: 1, chapter: 1 },
        },
      }))
  )
}

export function searchTimeline(
  sections: TimelineSection[],
  query: string,
  language: string
): CatalogResult[] {
  const english = language.startsWith('en')
  return sections.flatMap((section, sectionIndex) => {
    const title = (english ? section.titleEn : section.title) || section.title
    const period: CatalogResult[] = matchesQuery(
      query,
      section.title,
      section.titleEn,
      section.sectionTitle,
      section.sectionTitleEn
    )
      ? [
          {
            id: `period:${section.id}`,
            type: 'timeline',
            title,
            subtitle: english ? 'Period' : 'Époque',
            tab: { type: 'timeline', title, isRemovable: true, data: { sectionIndex } },
          },
        ]
      : []
    const events: CatalogResult[] = query.trim()
      ? section.events
          .filter(event => matchesQuery(query, event.title, event.titleEn))
          .map(event => ({
            id: `event:${section.id}:${event.id}`,
            type: 'timeline',
            title: (english ? event.titleEn : event.title) || event.title,
            subtitle: `${english ? 'Event' : 'Événement'} · ${title}`,
            tab: {
              type: 'timeline',
              title: (english ? event.titleEn : event.title) || event.title,
              isRemovable: true,
              data: { sectionIndex, eventSlug: event.slug, event: { ...event, sectionIndex } },
            },
          }))
      : []
    return [...period, ...events]
  })
}
