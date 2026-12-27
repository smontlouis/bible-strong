/** The persons and the places of the Bible, which open their page. */
export const entityScopes = ['person', 'place'] as const
/** What a search is for last: listed after the Bible and its studies. */
export const trailingCatalogScopes = ['commentary', 'plan', 'timeline', 'video'] as const
export const catalogScopes = [...entityScopes, ...trailingCatalogScopes] as const

export type EntityScope = (typeof entityScopes)[number]
export type CatalogScope = (typeof catalogScopes)[number]

export const isCatalogScope = (type: string | undefined): type is CatalogScope =>
  (catalogScopes as readonly (string | undefined)[]).includes(type)
