import { atom } from 'jotai/vanilla'
import { canRestoreTabs } from '~state/tabTables'
import { restoreTabsAtom, tabGroupsAtom, type TabGroup } from '~state/tabs'

/** Tabs closed, or that left the screen, and how to bring them back. */
export type TabUndo = {
  id: number
  message: string
  /** The group as it was. */
  before: TabGroup
  tabIds: string[]
  /** Puts the texts back where they were read. */
  goBackDown: () => void
}

const MAX_UNDOS = 10

const tabUndosAtom = atom<TabUndo[]>([])

export const addTabUndoAtom = atom(null, (get, set, undo: Omit<TabUndo, 'id'>) => {
  const undos = get(tabUndosAtom)
  set(tabUndosAtom, [...undos, { ...undo, id: (undos.at(-1)?.id ?? 0) + 1 }].slice(-MAX_UNDOS))
})

/** What was done last to the Tabs, unless the reader brought them back another way since. */
export const lastTabUndoAtom = atom(get => {
  const groups = get(tabGroupsAtom)
  return get(tabUndosAtom).findLast(({ before, tabIds }) => {
    const group = groups.find(candidate => candidate.id === before.id)
    return !!group && canRestoreTabs(group, before, tabIds)
  })
})

export const undoTabsAtom = atom(null, (get, set) => {
  const last = get(lastTabUndoAtom)
  if (!last) return
  const undos = get(tabUndosAtom)
  set(tabUndosAtom, undos.slice(0, undos.indexOf(last)))
  set(restoreTabsAtom, last)
  last.goBackDown()
})
