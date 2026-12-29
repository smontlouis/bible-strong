import type { MenuAction } from '~common/ui/MenuView'

/** Web only: what the « … » of a Tab offers to lay it beside others. None elsewhere. */
export const useTabLayoutActions = (
  _tabId?: string
): { actions: MenuAction[]; run: (id: string | undefined) => boolean } => ({
  actions: [],
  run: () => false,
})
