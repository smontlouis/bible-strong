import { useQuery } from '@tanstack/react-query'
import { atom } from 'jotai/vanilla'
import { localQueryOptions } from '~helpers/queryOptions'
import useLanguage from '~helpers/useLanguage'
import { loadConfessions, readRepositoryConfessions } from './confessionsLibrary'
import type { ConfessionsContent } from './types'

/**
 * The section's texts in the app's language, read once per launch. French is the source; the other
 * languages are built from it by the content's export (identifiers, weights and links never
 * change), and a text not translated yet stays in French.
 */
export const useConfessionsQuery = () => {
  const language = useLanguage()
  return useQuery({
    ...localQueryOptions,
    queryKey: ['confessions', language],
    queryFn: async () => readRepositoryConfessions(language) ?? (await loadConfessions(language)),
    staleTime: Infinity,
    gcTime: Infinity,
    retry: 1,
  })
}

/** The texts, there from the first render of a screen: `ConfessionsGate` waits for them. */
export const useConfessions = (): ConfessionsContent | null => useConfessionsQuery().data ?? null

/**
 * The tradition the reader looks from (« Voir depuis »): a filter of this visit, kept nowhere.
 */
export const confessionsViewpointAtom = atom<string | null>(null)
