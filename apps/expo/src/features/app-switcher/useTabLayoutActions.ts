import type { MenuAction } from '~common/ui/MenuView'
import { usePhoneTabActions } from './usePhoneTabActions'

/**
 * What the « … » of a Tab offers about those kept with it. The web's wide layout also lays them
 * side by side (useTabLayoutActions.web).
 */
export const useTabLayoutActions = (
  _tabId?: string
): { actions: MenuAction[]; run: (id: string | undefined) => boolean } => usePhoneTabActions()
