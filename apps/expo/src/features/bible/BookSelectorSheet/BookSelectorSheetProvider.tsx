import { type SheetRef } from '~common/sheet'
import React, { createContext, useContext, useRef } from 'react'
import type { BibleTab, BibleTabActions } from '~state/tabs'
import BookSelectorSheet, {
  bookSelectorDataAtom,
} from '~features/bible/BookSelectorSheet/BookSelectorSheet'
import VersionSelectorSheet from '../VersionSelectorSheet/VersionSelectorSheet'
import { versionSelectorDataAtom, type VersionSelectorActions } from '../VersionSelectorSheet/state'
import { useSetAtom } from 'jotai/react'
import type { BibleVersionCoverage } from '~helpers/biblesDb'

interface BookSelectorContextType {
  openBookSelector: ({
    actions,
    data,
    coverage,
  }: {
    actions: BibleTabActions
    data: BibleTab['data']
    coverage?: BibleVersionCoverage
    bookIntroductions?: boolean
  }) => void
  openVersionSelector: ({
    actions,
    data,
    parallelVersionIndex,
  }: {
    actions: VersionSelectorActions
    data: BibleTab['data']
    parallelVersionIndex?: number
  }) => void
}

const BookSelectorContext = createContext<BookSelectorContextType | null>(null)

export const useBookAndVersionSelector = () => {
  const context = useContext(BookSelectorContext)
  if (!context) {
    throw new Error('useBookAndVersionSelector must be used within a BookSelectorProvider')
  }
  return context
}

export const BookSelectorSheetProvider = ({ children }: { children: React.ReactNode }) => {
  const bookSheetRef = useRef<SheetRef>(null)
  const versionSheetRef = useRef<SheetRef>(null)
  const setBookSelectorData = useSetAtom(bookSelectorDataAtom)
  const setVersionSelectorData = useSetAtom(versionSelectorDataAtom)

  const openBookSelector = ({
    actions,
    data,
    coverage,
    bookIntroductions,
  }: {
    actions: BibleTabActions
    data: BibleTab['data']
    coverage?: BibleVersionCoverage
    bookIntroductions?: boolean
  }) => {
    setBookSelectorData({ actions, data, coverage, bookIntroductions })
    bookSheetRef.current?.present()
  }

  const openVersionSelector = ({
    actions,
    data,
    parallelVersionIndex,
  }: {
    actions: VersionSelectorActions
    data: BibleTab['data']
    parallelVersionIndex?: number
  }) => {
    setVersionSelectorData({ actions, data, parallelVersionIndex })
    versionSheetRef.current?.present()
  }

  return (
    <BookSelectorContext.Provider value={{ openBookSelector, openVersionSelector }}>
      {children}
      <BookSelectorSheet sheetRef={bookSheetRef} />
      <VersionSelectorSheet sheetRef={versionSheetRef} />
    </BookSelectorContext.Provider>
  )
}
