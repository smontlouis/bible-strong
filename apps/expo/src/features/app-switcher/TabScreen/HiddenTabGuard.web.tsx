import { useEffect } from 'react'
import { setInert } from '~helpers/useInert'
import { findTabSurface } from '../tabPages.web'

/** Leaves a Tab out of sight, still mounted, out of the Tab key's way. */
export default function HiddenTabGuard({ tabId, isHidden }: { tabId: string; isHidden: boolean }) {
  useEffect(() => setInert(findTabSurface(tabId), isHidden), [tabId, isHidden])
  return null
}
