import { produce } from 'immer'
import { selectBibleTabVersion } from '~helpers/bibleTabVersionSelection'
import { isFullScreenBibleAtom } from '~state/app'
import {
  getAdjacentChapter,
  getBibleContextDisplayMode,
  isBookIntroduction,
  openAdjacentChapter,
  setParallelColumnVersion,
} from '~state/bibleTabRecipes'
import { savedParallelVersionsAtom, type VersionCode } from '~state/tabs'
import { canGoToNextPlanChapter, canGoToPreviousPlanChapter } from '../planPassage'
import type { ReaderRule, ReadingIntent } from './types'
import type { Reader, ReaderSnapshot, ReaderWorld } from './world'

type ReadingContext = { reader: Reader; snapshot: ReaderSnapshot; world: ReaderWorld }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const isColumn = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0

export const decodeReadingIntent = (value: unknown): ReadingIntent | undefined => {
  if (!isRecord(value)) return undefined
  switch (value.kind) {
    case 'next-chapter':
    case 'previous-chapter':
    case 'hide-controls':
    case 'show-controls':
    case 'plan-day-step':
    case 'retry-book-introduction':
    case 'close-strong-word':
    case 'toggle-reading-controls':
    case 'hide-reading-controls':
      return { kind: value.kind }
    case 'open-chapter':
      return typeof value.chapter === 'number' &&
        Number.isInteger(value.chapter) &&
        value.chapter > 0
        ? { kind: value.kind, chapter: value.chapter }
        : undefined
    case 'choose-column-version':
      return isColumn(value.column) ? { kind: value.kind, column: value.column } : undefined
    case 'open-column-text-mode':
      return (value.mode === 'strong' || value.mode === 'interlinear') && isColumn(value.column)
        ? { kind: value.kind, mode: value.mode, column: value.column }
        : undefined
    default:
      return undefined
  }
}

const getChapterTarget = (
  intent: Extract<ReadingIntent, { kind: 'next-chapter' | 'previous-chapter' }>,
  { snapshot, world }: Omit<ReadingContext, 'reader'>
) => {
  const data = world.store.get(snapshot.tabAtom).data
  return getAdjacentChapter(
    data,
    intent.kind === 'next-chapter' ? 'next' : 'previous',
    snapshot.coverage,
    { bookIntroductions: snapshot.bookIntroductions }
  )
}

/** The rule refusing a reading intent, checked before any effect. */
export const getReadingRefusal = (
  intent: ReadingIntent,
  { snapshot, world }: Omit<ReadingContext, 'reader'>
): ReaderRule | undefined => {
  switch (intent.kind) {
    case 'next-chapter':
    case 'previous-chapter': {
      const data = world.store.get(snapshot.tabAtom).data
      // An introduction always leads on to its first chapter, whatever holds a chapter (ADR-0121).
      if (intent.kind === 'next-chapter' && isBookIntroduction(data)) return undefined
      if (getBibleContextDisplayMode(data) === 'focused') return 'focus'
      if (snapshot.annotationMode) return 'annotation-mode'
      const location = { book: data.selectedBook.Numero, chapter: data.selectedChapter }
      const canGoToPlanChapter =
        intent.kind === 'next-chapter' ? canGoToNextPlanChapter : canGoToPreviousPlanChapter
      if (!canGoToPlanChapter(data.planPassage, location)) return 'plan-passage'
      if (!getChapterTarget(intent, { snapshot, world })) return 'no-chapter'
      return undefined
    }
    case 'hide-controls':
      if (snapshot.isFormSheet) return 'form-sheet'
      if (snapshot.keepControlsVisible) return 'controls-kept-visible'
      return undefined
    case 'show-controls':
      return snapshot.isFormSheet ? 'form-sheet' : undefined
    case 'plan-day-step':
      return snapshot.hasPlanDayStep ? undefined : 'no-plan-day-step'
    case 'open-chapter': {
      const data = world.store.get(snapshot.tabAtom).data
      return intent.chapter <= data.selectedBook.Chapitres ? undefined : 'no-chapter'
    }
    case 'choose-column-version':
    case 'open-column-text-mode':
    case 'retry-book-introduction':
    case 'close-strong-word':
    case 'toggle-reading-controls':
    case 'hide-reading-controls':
      return undefined
  }
}

export const applyReadingIntent = async (
  intent: ReadingIntent,
  { reader, snapshot, world }: ReadingContext
) => {
  const { store } = world
  const { tabAtom } = snapshot
  switch (intent.kind) {
    case 'next-chapter':
    case 'previous-chapter': {
      const target = getChapterTarget(intent, { snapshot, world })
      if (!target) return
      if (world.routes) {
        if (target.bookIntro)
          world.routes.openChapter(target.book, target.chapter, { bookIntro: true })
        else world.routes.openChapter(target.book, target.chapter)
        return
      }
      store.set(
        tabAtom,
        produce(draft => {
          openAdjacentChapter(draft.data, target)
        })
      )
      return
    }
    case 'hide-controls':
      store.set(isFullScreenBibleAtom, true)
      return
    case 'show-controls':
      store.set(isFullScreenBibleAtom, false)
      return
    case 'plan-day-step':
      reader.surface({ kind: 'plan-day-step' })
      return
    case 'close-strong-word':
      reader.surface({ kind: 'strong-selection-closed' })
      return
    case 'toggle-reading-controls':
      reader.surface({ kind: 'reading-controls', show: 'toggle' })
      return
    case 'hide-reading-controls':
      reader.surface({ kind: 'reading-controls', show: false })
      return
    case 'open-chapter': {
      const { selectedBook: book } = store.get(tabAtom).data
      if (world.routes) {
        world.routes.openChapter(book, intent.chapter)
        return
      }
      store.set(
        tabAtom,
        produce(draft => {
          openAdjacentChapter(draft.data, { book, chapter: intent.chapter })
        })
      )
      return
    }
    case 'retry-book-introduction': {
      // Every language of the book's introduction: the page shows the one of the reader.
      const { selectedBook } = store.get(tabAtom).data
      await world.refetch(['book-introduction', selectedBook.Numero])
      return
    }
    case 'choose-column-version':
      world.openVersionSelector({
        actions: {
          setSelectedVersion: (version: VersionCode) =>
            store.set(
              tabAtom,
              produce(draft => {
                draft.data = selectBibleTabVersion(draft.data, version)
              })
            ),
          setParallelVersion: (version: VersionCode, index: number) => {
            store.set(
              tabAtom,
              produce(draft => {
                setParallelColumnVersion(draft.data, index, version)
              })
            )
            // The next parallel reading starts from the columns chosen last.
            store.set(savedParallelVersionsAtom, store.get(tabAtom).data.parallelVersions)
          },
        },
        data: store.get(tabAtom).data,
        parallelVersionIndex: intent.column === 0 ? undefined : intent.column - 1,
      })
      return
    case 'open-column-text-mode':
      reader.surface({ kind: 'column-text-mode', mode: intent.mode, column: intent.column })
      return
  }
}
