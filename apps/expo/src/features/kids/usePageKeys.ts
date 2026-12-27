import { useWebKeys } from '~helpers/useWebKeys'

import { useKidsSheet } from './KidsSheet'

const nothing = () => {}

/** The keys that turn the pages of a story in a browser. */
export const usePageKeys = (previous = nothing, next = nothing) => {
  const { covered } = useKidsSheet()
  useWebKeys(
    {
      ArrowLeft: previous,
      PageUp: previous,
      ArrowRight: next,
      PageDown: next,
    },
    !covered
  )
}
