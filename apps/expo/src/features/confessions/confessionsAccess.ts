import { useDevToolsEnabled } from '~helpers/devToolsAccess'

/**
 * Who sees « Une foi, des traditions » while its content is reviewed (ADR-0130): development
 * builds, and the accounts that have the dev tools in the published app too.
 */
export const useConfessionsOpen = () => useDevToolsEnabled()
