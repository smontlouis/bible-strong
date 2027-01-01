import { useState } from 'react'
import { useAtomValue } from 'jotai/react'
import { atom } from 'jotai/vanilla'
import { getTabChain } from '~state/tabFollowing'
import { activeGroupAtom } from '~state/tabs'

/** Whether a Tab has a Bible text beside it to go with, its chain cut or not. */
export const useIsLaidBesideText = (tabId: string) => {
  const [isBesideAtom] = useState(() =>
    atom(get => getTabChain(get(activeGroupAtom), tabId) !== undefined)
  )
  return useAtomValue(isBesideAtom)
}
