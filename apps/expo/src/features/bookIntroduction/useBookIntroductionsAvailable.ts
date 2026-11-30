import { useAtomValue } from 'jotai/react'
import { useSelector } from 'react-redux'

import { mobileResourceCatalogAtom } from '~helpers/mobileResourceCatalog'
import type { RootState } from '~redux/modules/reducer'
import { isBookIntroductionsBetweenBooksEnabled } from '~redux/modules/user/settings'

/**
 * The Book introductions exist once the catalog lists them (ADR-0121): until then the reader
 * neither offers them in the book selector nor goes through them between books.
 */
export const useBookIntroductionsAvailable = () =>
  Boolean(useAtomValue(mobileResourceCatalogAtom).resources['book-introductions'])

/** Moving from one book to the next goes through its introduction, unless the reader turned it off. */
export const useBookIntroductionsBetweenBooks = () => {
  const available = useBookIntroductionsAvailable()
  const enabled = useSelector((state: RootState) =>
    isBookIntroductionsBetweenBooksEnabled(state.user.bible.settings.bookIntroductions)
  )
  return available && enabled
}
