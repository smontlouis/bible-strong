import { Command } from 'cmdk'
import { useTranslation } from 'react-i18next'
import type { SearchEntityResult } from '~features/search/shared/searchResultTypes'
import generateUUID from '~helpers/generateUUID'
import type { TabItem, VersionCode } from '~state/tabs'
import { createScopedPassageTab } from './scopes'

export default function PassageSuggestions({
  items,
  introductions = [],
  version,
  compare = false,
  onSelect,
}: {
  items: SearchEntityResult[]
  /** Book introductions (ADR-0121): results that carry the tab they open. */
  introductions?: SearchEntityResult[]
  version: VersionCode
  compare?: boolean
  onSelect: (tab: TabItem) => void
}) {
  const { t } = useTranslation()
  const open = (item: SearchEntityResult, comparison: boolean) => {
    const tab = createScopedPassageTab(comparison ? 'compare' : 'bible', item, version)
    if (tab) onSelect(tab)
  }
  return (
    <Command.Group heading={t(compare ? 'tabs.compare' : 'Passage')}>
      {introductions.map(item => (
        <Command.Item
          key={item.id}
          value={`passage:${item.id}`}
          onSelect={() => {
            if (item.catalogResult)
              onSelect({ ...item.catalogResult.tab, id: generateUUID() } as TabItem)
          }}
        >
          <span className="bs-command-item-text">{item.title}</span>
        </Command.Item>
      ))}
      {items.map(item => (
        <Command.Item
          key={item.id}
          value={`passage:${item.id}`}
          onSelect={() => open(item, compare)}
        >
          <span className="bs-command-item-text">{item.title}</span>
        </Command.Item>
      ))}
    </Command.Group>
  )
}
