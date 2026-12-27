/** The persons and the places of the Bible, which open their page. */
export const entityScopes = ['person', 'place'] as const
/** What a search is for last: listed after the Bible and its studies. */
export const trailingCatalogScopes = ['commentary', 'plan', 'timeline', 'video'] as const
export const catalogScopes = [...entityScopes, ...trailingCatalogScopes] as const

export type EntityScope = (typeof entityScopes)[number]
export type CatalogScope = (typeof catalogScopes)[number]

export const isCatalogScope = (type: string | undefined): type is CatalogScope =>
  (catalogScopes as readonly (string | undefined)[]).includes(type)

/**
 * Whether a failed catalog replaces the whole list with its retry. A person or place list that
 * cannot be read never hides what the other sources found, or are still looking for.
 */
export const catalogFailureTakesOver = (
  errors: readonly CatalogScope[],
  { isLoading, hasResults }: { isLoading: boolean; hasResults: boolean }
) =>
  errors.some(
    type => !(entityScopes as readonly CatalogScope[]).includes(type) || (!isLoading && !hasResults)
  )
