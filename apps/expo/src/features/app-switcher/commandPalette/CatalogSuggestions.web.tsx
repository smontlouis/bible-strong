import { tabContentKey } from './priorities'
import { useSelectCatalogResult } from '~features/search/discovery/useSelectCatalogResult'
import { Command } from 'cmdk'
import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { useCatalogSearch } from '~features/search/discovery/useCatalogSearch'
import {
  entityScopes,
  trailingCatalogScopes,
  type CatalogScope,
  type EntityScope,
} from '~features/search/discovery/catalogScopes'
import type { CatalogRoute } from '~features/search/discovery/catalogSearch'
import { searchItemFilterConfig } from '~features/search/shared/searchItemFilterConfig'
import SearchTypeIcon from '~features/search/shared/SearchTypeIcon'
import type { TabItem } from '~state/tabs'
import generateUUID from '~helpers/generateUUID'
import TabIcon from '../utils/getIconByTabType'

export default function CatalogSuggestions({
  query,
  scope,
  onSelect,
  onOpenRoute,
  types = trailingCatalogScopes,
  excludedKeys = [],
}: {
  query: string
  /** The catalogs to suggest from, in order. */
  types?: readonly CatalogScope[]
  excludedKeys?: string[]
  scope?: CatalogScope
  onSelect: (tab: TabItem) => void
  /** Opens a result that is a page rather than a tab. */
  onOpenRoute: (route: CatalogRoute) => void
}) {
  const { t } = useTranslation()
  const selection = useSelectCatalogResult(onSelect)
  const { items, loading, errors, retry } = useCatalogSearch(query, scope, true, types)
  // Before the other contents, a name that is not found or not read yet says nothing.
  const leads = types.every(type => entityScopes.includes(type as EntityScope))
  const [limit, setLimit] = useState<Partial<Record<CatalogScope, number>>>({})
  return (
    <>
      {types
        .filter(type => !scope || type === scope)
        .map(type => {
          const matches = items.filter(
            item =>
              item.type === type &&
              // The palette shows a few rows: a description that carries the words is left to the search.
              item.match !== 'description' &&
              !(item.tab && excludedKeys.includes(tabContentKey(item.tab) || ''))
          )
          const visibleLimit = limit[type] ?? (scope ? 12 : 3)
          if (!matches.length) return null
          return (
            <Command.Group key={type} heading={t(searchItemFilterConfig[type].labelKey)}>
              {matches.slice(0, visibleLimit).map(item => (
                <Command.Item
                  key={item.id}
                  value={item.id}
                  disabled={selection.loading}
                  onSelect={() =>
                    item.route
                      ? onOpenRoute(item.route)
                      : void selection.select({ ...item.tab, id: generateUUID() } as TabItem)
                  }
                >
                  <span className="bs-command-item-label">
                    <span className="bs-command-item-icon">
                      {type === 'commentary' || type === 'plan' || type === 'timeline' ? (
                        <TabIcon type={type} size={16} />
                      ) : (
                        <SearchTypeIcon type={type} size={16} />
                      )}
                    </span>
                    <span className="bs-command-content-text">
                      <span className="bs-command-item-text">{item.title}</span>
                      <span className="bs-command-description">{item.subtitle}</span>
                    </span>
                  </span>
                </Command.Item>
              ))}
              {matches.length > visibleLimit && (
                <Command.Item
                  value={`more:${type}`}
                  onSelect={() => setLimit(value => ({ ...value, [type]: visibleLimit + 12 }))}
                >
                  {t('Voir plus')}
                </Command.Item>
              )}
            </Command.Group>
          )
        })}
      {((loading.length > 0 && !leads) || selection.loading) && (
        <div className="bs-command-status">{t('Chargement...')}</div>
      )}
      {errors.length > 0 && !leads && (
        <Command.Item value="catalog:retry" onSelect={retry}>
          {t('Réessayer')}
        </Command.Item>
      )}
      {scope && !loading.length && !items.length && (
        <div className="bs-command-status">{t('commandPalette.noResults')}</div>
      )}
    </>
  )
}
