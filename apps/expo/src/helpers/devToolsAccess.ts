/**
 * Who has the tools of development (the Dev section of « Plus », the playground, the scenarios of
 * « Mon parcours », the reading debug panel): every development build, and the accounts below in
 * any build. It only shows tools of the device: nothing on a server may rely on it. What serves
 * the build itself (logs, dev servers, App Check, debug endpoints) stays under `__DEV__`.
 */
import { useSelector } from 'react-redux'

import type { RootState } from '~redux/modules/reducer'

const DEV_TOOLS_EMAILS: ReadonlySet<string> = new Set([
  'test@test.com',
  's.montlouis.calixte@gmail.com',
])

export const hasDevToolsAccount = (user: { id?: string; email?: string | null }) =>
  Boolean(user.id && user.email && DEV_TOOLS_EMAILS.has(user.email.trim().toLowerCase()))

/** For code outside React. */
export const selectDevToolsEnabled = (state: Pick<RootState, 'user'>) =>
  __DEV__ || hasDevToolsAccount(state.user)

export const useDevToolsEnabled = () => useSelector(selectDevToolsEnabled)
