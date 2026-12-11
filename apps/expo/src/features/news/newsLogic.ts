import type { NewsEntry, NewsText } from './newsTypes'

/** Entries this reader has seen, by id. */
export type SeenNews = Record<string, true>

export const newsText = (text: NewsText, lang: string) =>
  lang === 'fr' ? text.fr : text.en || text.fr

export const newsTitle = (entry: NewsEntry, lang: string, versionLabel: string) =>
  entry.title ? newsText(entry.title, lang) : versionLabel

const versionParts = (version: string) => version.split('.').map(part => Number(part) || 0)

export function compareVersions(a: string, b: string) {
  const left = versionParts(a)
  const right = versionParts(b)
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const difference = (left[i] ?? 0) - (right[i] ?? 0)
    if (difference) return Math.sign(difference)
  }
  return 0
}

/** What this app version shows, newest first. */
export const visibleNews = (entries: NewsEntry[], appVersion: string) =>
  entries
    .filter(entry => !entry.minVersion || compareVersions(appVersion, entry.minVersion) >= 0)
    .sort((a, b) => b.publishedAt - a.publishedAt)

/**
 * New to this reader: not seen, and published after the device's baseline. What came before
 * the reader arrived (or before the last changelog they saw in the old sheet) is not news.
 */
export const isUnseenNews = (entry: NewsEntry, seen: SeenNews, baseline: number) =>
  !seen[entry.id] && entry.publishedAt > baseline

export const unseenNews = (entries: NewsEntry[], seen: SeenNews, baseline: number | null) =>
  baseline == null ? [] : entries.filter(entry => isUnseenNews(entry, seen, baseline))

/** Only the latest message is ever offered: older unseen ones wait on the page. */
export function messageToOffer(entries: NewsEntry[], seen: SeenNews, baseline: number | null) {
  const latest = entries.find(entry => entry.kind === 'message')
  return latest && baseline != null && isUnseenNews(latest, seen, baseline) ? latest : undefined
}

export const markNewsSeen = (seen: SeenNews, entries: NewsEntry[]): SeenNews => {
  if (entries.every(entry => seen[entry.id])) return seen
  const next = { ...seen }
  for (const entry of entries) next[entry.id] = true
  return next
}

/**
 * Where a device starts counting news, set once. A new reader starts now. A reader who used the
 * old changelog sheet starts at the last entry it showed them, the history imported from it
 * keeping its dates; one who never dismissed it starts now too.
 */
export function newsBaseline({
  now,
  legacySeen,
}: {
  now: number
  /** Keys of `user.bible.changelog`: the dates (ms, as text) of the old entries seen. */
  legacySeen: string[]
}) {
  const dates = legacySeen.map(Number).filter(Number.isFinite)
  return dates.length ? Math.max(...dates) : now
}

/** A Firestore document read as an entry, or nothing when it lacks what the page needs. */
export function readNewsEntry(id: string, data: unknown): NewsEntry | undefined {
  if (!data || typeof data !== 'object') return undefined
  const value = data as Partial<NewsEntry>
  const isText = (text: unknown): text is NewsText =>
    !!text && typeof text === 'object' && typeof (text as NewsText).fr === 'string'
  if (value.kind !== 'message' && value.kind !== 'update') return undefined
  if (typeof value.publishedAt !== 'number' || !isText(value.body)) return undefined
  if (value.title !== undefined && !isText(value.title)) return undefined
  if (!value.title && !value.version) return undefined
  const cta =
    value.cta && isText(value.cta.label) && typeof value.cta.link === 'string'
      ? value.cta
      : undefined
  return {
    id,
    kind: value.kind,
    publishedAt: value.publishedAt,
    body: value.body,
    ...(value.title ? { title: value.title } : {}),
    ...(typeof value.version === 'string' ? { version: value.version } : {}),
    // An https:// picture, or the name of an illustration bundled with the app.
    ...(typeof value.cover === 'string' && /^(https:\/\/|[a-z0-9-]+$)/.test(value.cover)
      ? { cover: value.cover }
      : {}),
    ...(cta ? { cta } : {}),
    ...(typeof value.minVersion === 'string' ? { minVersion: value.minVersion } : {}),
  }
}

/** The first words of a message, as plain text, for its card on the page. */
export const newsExcerpt = (markdown: string) =>
  markdown
    .replace(/^#{1,6}\s+.*$/gm, '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_>`]/g, '')
    .replace(/^-\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 240)

export type NewsSectionKind = 'new' | 'improvement' | 'fix'
export type NewsSection = { heading?: string; kind?: NewsSectionKind; body: string }

const SECTION_KINDS: [RegExp, NewsSectionKind][] = [
  [/^(nouveaut[ée]s?|nouveau|new|what'?s new)$/i, 'new'],
  [/^(am[ée]liorations?|improvements?|improved)$/i, 'improvement'],
  [/^(corrections?|correctifs?|bugs?|fixe?s?|fixed|bug fixes)$/i, 'fix'],
]

/**
 * An update read as its sections: each `### Nouveautés`, `### Améliorations` or
 * `### Corrections` of one version gets its own tag; text before the first one has none.
 */
export function newsSections(markdown: string): NewsSection[] {
  const sections: NewsSection[] = []
  let current: NewsSection = { body: '' }
  for (const line of markdown.split('\n')) {
    const heading = line.match(/^###\s+(.+?)\s*$/)
    if (heading) {
      if (current.heading || current.body.trim()) sections.push(current)
      const name = heading[1]
      current = {
        heading: name,
        kind: SECTION_KINDS.find(([test]) => test.test(name))?.[1],
        body: '',
      }
    } else current.body += `${line}\n`
  }
  if (current.heading || current.body.trim()) sections.push(current)
  return sections.map(section => ({ ...section, body: section.body.trim() }))
}
