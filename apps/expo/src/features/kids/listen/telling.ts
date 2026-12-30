import { atom, useAtomValue } from 'jotai'
import { useMemo } from 'react'

import type { Told } from './score'

/** Where the voice is in the open story; nothing while it is not told. */
export const toldAtom = atom<Told>()

/** The seconds of the recording its words begin at, page by page, once they have come. */
export const toldWordsAtom = atom<number[][]>()

/**
 * How far into each page its sentences begin, from 0 to 1, for the pages whose words have come.
 * The first one begins with the page.
 */
export const sentencesAtom = atom<number[][]>([])

/** How much of a page the voice has told; nothing when it is not on it. */
export const useToldProgress = (page: number) =>
  useAtomValue(
    useMemo(
      () =>
        atom(get => {
          const told = get(toldAtom)
          // A step is less than a point wide: the bar seems to flow.
          return told?.page === page ? Math.round(told.progress * 200) / 200 : undefined
        }),
      [page]
    )
  )

/** How many words of a page have been said. A page left behind keeps them all while it turns. */
export const useSaidWords = (page: number) =>
  useAtomValue(
    useMemo(
      () =>
        atom(get => {
          const told = get(toldAtom)
          const starts = get(toldWordsAtom)?.[page]
          if (!told || !starts || told.page < page) return 0
          const next = told.page > page ? -1 : starts.findIndex(start => start > told.second)
          return next < 0 ? starts.length : next
        }),
      [page]
    )
  )
