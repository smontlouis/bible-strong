import type { BookIntroductionLanguage } from '@bible-strong/resource-domain/contracts/bookIntroductionContract'
import { useQuery } from '@tanstack/react-query'
import { useResourceAccess } from '~features/resources/resourceAccess'

/**
 * The introduction of a book in the reader's language, from the installed copy or the Resource
 * API. `data` is null when the book has none; a failure is kept for the page to offer a retry.
 */
export const useBookIntroduction = (
  book: number,
  language: BookIntroductionLanguage,
  enabled = true
) => {
  const resources = useResourceAccess()
  return useQuery({
    queryKey: ['book-introduction', book, language],
    queryFn: ({ signal }) => resources.bookIntroductions.load(book, language, signal),
    enabled,
    staleTime: Infinity,
    networkMode: 'always',
  })
}
