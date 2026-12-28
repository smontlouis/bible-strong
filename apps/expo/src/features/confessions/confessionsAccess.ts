import { useSelector } from 'react-redux'

import { selectDevToolsEnabled } from '~helpers/devToolsAccess'
import type { RootState } from '~redux/modules/reducer'

import { CONFESSIONS_BUNDLED } from './content/bundledConfessions'

/**
 * Who sees « Une foi, des traditions » while its content is reviewed (ADR-0130): development
 * builds, and on phones the accounts that have the dev tools, in the published app too.
 */
export const selectConfessionsOpen = (state: Pick<RootState, 'user'>) =>
  __DEV__ || (CONFESSIONS_BUNDLED && selectDevToolsEnabled(state))

export const useConfessionsOpen = () => useSelector(selectConfessionsOpen)
