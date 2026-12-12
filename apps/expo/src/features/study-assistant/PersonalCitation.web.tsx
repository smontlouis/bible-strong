import type { ReactNode } from 'react'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import { useOpenPersonalItem } from './useOpenPersonalItem'

/** A citation of the reader's own note, study, link or highlight: it opens the item. */
export default function PersonalCitation({
  itemKey,
  children,
}: {
  itemKey: string
  children: ReactNode
}) {
  const open = useOpenPersonalItem(usePushRouteOnce())
  return (
    <button type="button" className="bs-assistant-passage-link" onClick={() => open(itemKey)}>
      {children}
    </button>
  )
}
