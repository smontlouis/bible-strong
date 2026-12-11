/** A text in French, and in English when it was written. */
export type NewsText = { fr: string; en?: string }

/**
 * One entry of the Nouveautés page, as `yarn changelog:publish` writes it to the Firestore
 * `news` collection from a Markdown file of `changelog/` (see changelog/README.md).
 */
export type NewsEntry = {
  id: string
  /** `update`: shown on the page only. `message`: the latest unseen one is offered once. */
  kind: 'message' | 'update'
  publishedAt: number
  title?: NewsText
  /** Markdown. */
  body: NewsText
  version?: string
  cover?: string
  cta?: { label: NewsText; link: string }
  /** App versions below it do not show the entry. */
  minVersion?: string
}
