import type { TFunction } from 'i18next'
import { atom } from 'jotai/vanilla'

import type { FiltersHeaderItem } from '~common/FiltersHeader'

import type { CardAlbumFilter, CardAlbumOrder } from './cardCollection'

export const CARD_ALBUM_FILTERS: CardAlbumFilter[] = ['all', 'found', 'missing']
export const CARD_ALBUM_ORDERS: CardAlbumOrder[] = ['bible', 'recent']

/**
 * What the album of the « Cartes » tab of « Mon parcours » shows: the page's menu sets it, the
 * album reads it. The album's own page keeps its filter to itself.
 */
export const journeyCardAlbumViewAtom = atom<{ filter: CardAlbumFilter; order: CardAlbumOrder }>({
  filter: 'all',
  order: 'bible',
})

type View = { filter: CardAlbumFilter; order: CardAlbumOrder }

/** The album's two filters, for its filter button: what it shows, and in which order. */
export const cardAlbumFilters = (
  view: View,
  set: (view: View) => void,
  t: TFunction
): FiltersHeaderItem[] => [
  {
    key: 'show',
    icon: 'filter',
    label: t('collection.show'),
    value: t(`collection.filters.${view.filter}`),
    active: view.filter !== 'all',
    onPress: () => {},
    options: CARD_ALBUM_FILTERS.map(item => ({
      key: item,
      label: t(`collection.filters.${item}`),
      selected: item === view.filter,
      onSelect: () => set({ ...view, filter: item }),
    })),
  },
  {
    key: 'order',
    icon: 'clock',
    label: t('collection.order'),
    value: t(`collection.sort.${view.order}`),
    active: view.order !== 'bible',
    onPress: () => {},
    options: CARD_ALBUM_ORDERS.map(item => ({
      key: item,
      label: t(`collection.sort.${item}`),
      selected: item === view.order,
      onSelect: () => set({ ...view, order: item }),
    })),
  },
]
