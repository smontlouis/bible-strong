import { useState } from 'react'
import { Platform } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { Book } from '~assets/bible_versions/books-desc'
import { useLocalSearchParams } from 'expo-router'
import { atom } from 'jotai/vanilla'
import { BibleContextDisplayMode, BibleTab } from '../../state/tabs'
import { useDefaultBibleVersion } from '../../state/useDefaultBibleVersion'
import BibleTabScreen from './BibleTabScreen'
import { IS_FORM_SHEET } from '~helpers/constants'
import {
  getBibleLocationVerseKeys,
  resolveBibleVerses,
  shouldShowBibleReferenceUnavailable,
} from '~helpers/bibleVerseResolver'
import Box from '~common/ui/Box'
import { useResourceAccess } from '~features/resources/resourceAccess'
import { resourceQueryKeys } from '~helpers/resourceQueryKeys'
import type { StrongMode } from '~helpers/strongBiblePublications'
import { selectBibleReferenceVersion } from '~helpers/bibleReferenceVersion'
import {
  BiblePartialReferenceNotice,
  BibleReferenceUnavailable,
} from './BibleReferenceAvailability'
import type { BibleRouteNavigationAdapter } from '~state/bibleRouteNavigation'
import { createBibleRouteTab, type BibleRouteInput } from './bibleRouteTab'

export type { BibleRouteInput }

type BibleScreenContentProps = BibleRouteInput

type BibleScreenContentRouteProps = BibleScreenContentProps & {
  routeNavigation?: BibleRouteNavigationAdapter
}

const BibleScreenContent = ({
  focusVerses,
  isSelectionMode,
  contextDisplayMode,
  book,
  chapter,
  verse,
  version,
  strongMode,
  interlinearMode,
  interlinearLocale,
  annotationId,
  planEndChapter,
  planEntity,
  bookIntro,
  routeNavigation,
}: BibleScreenContentRouteProps) => {
  // Always create an on-the-fly atom for this screen
  const [bibleAtom] = useState(() =>
    atom<BibleTab>(
      createBibleRouteTab({
        focusVerses,
        isSelectionMode,
        contextDisplayMode,
        book,
        chapter,
        verse,
        version,
        strongMode,
        interlinearMode,
        interlinearLocale,
        planEndChapter,
        planEntity,
        bookIntro,
      })
    )
  )

  const screen = (
    <BibleTabScreen
      bibleAtom={bibleAtom}
      isFormSheet={IS_FORM_SHEET}
      isInTab={false}
      initialAnnotationId={annotationId}
      routeNavigation={routeNavigation}
    />
  )
  if (Platform.OS !== 'web') return screen

  // The page places its floating button with `position: fixed`: the transform keeps it in the
  // panel, as the one of a Tab keeps it in its tile.
  return (
    <Box className="flex-1" style={{ transform: [{ translateX: 0 }] }}>
      {screen}
    </Box>
  )
}

export const BibleRouteScreen = ({
  input,
  routeNavigation,
}: {
  input: BibleRouteInput
  routeNavigation?: BibleRouteNavigationAdapter
}) => {
  const {
    focusVerses,
    isSelectionMode,
    contextDisplayMode,
    book,
    chapter,
    verse,
    version: requestedVersion,
    strongMode,
    interlinearMode,
    interlinearLocale,
    annotationId,
    planEndChapter,
    planEntity,
    bookIntro,
  } = input
  const defaultVersion = useDefaultBibleVersion()
  const resources = useResourceAccess()
  const bookNumber = typeof book === 'number' ? book : book?.Numero
  const requestedVerseKeys = getBibleLocationVerseKeys({
    book: bookNumber,
    chapter,
    verse,
    focusVerses,
  })
  const requestedVerseKeysSignature = requestedVerseKeys.join('|')
  const shouldResolveVersion = Boolean(bookNumber && chapter)
  const resolutionQuery = useQuery({
    queryKey: [
      ...resourceQueryKeys.bibleVerseSelection(
        requestedVersion || defaultVersion,
        requestedVerseKeys
      ),
      'screen-resolution',
      requestedVerseKeysSignature,
    ],
    queryFn: async () => {
      const referenceVersion = await selectBibleReferenceVersion(
        requestedVersion || defaultVersion,
        bookNumber ? [bookNumber] : [],
        resources.bibleContent
      )
      return resolveBibleVerses(
        {
          verseKeys: requestedVerseKeys,
          preferredVersion: referenceVersion,
          defaultVersion,
        },
        {
          loadVerseTexts: (version, verseKeys) =>
            resources.bibleContent.loadVerseTexts({ version, verseKeys }),
        }
      )
    },
    enabled: shouldResolveVersion,
    staleTime: Infinity,
  })
  const resolvedVersion = resolutionQuery.data?.version || requestedVersion || defaultVersion
  const resolutionStatus = shouldResolveVersion
    ? resolutionQuery.isError
      ? 'reference-only'
      : (resolutionQuery.data?.status ?? 'resolved')
    : 'resolved'
  const missingVerseKeys = resolutionQuery.isError
    ? requestedVerseKeys
    : (resolutionQuery.data?.missingVerseKeys ?? [])
  const isResolvingVersion = shouldResolveVersion && resolutionQuery.isPending
  const routeIdentity = JSON.stringify([
    resolvedVersion,
    bookNumber,
    chapter,
    verse,
    focusVerses,
    contextDisplayMode,
    strongMode,
    interlinearMode,
    interlinearLocale,
    annotationId,
    planEndChapter,
    planEntity,
  ])

  if (isResolvingVersion) return null
  if (shouldShowBibleReferenceUnavailable(resolutionStatus)) {
    return <BibleReferenceUnavailable verseKeys={requestedVerseKeys} />
  }

  const content = (
    <BibleScreenContent
      key={routeIdentity}
      focusVerses={focusVerses}
      isSelectionMode={isSelectionMode}
      contextDisplayMode={contextDisplayMode}
      book={book}
      chapter={chapter}
      verse={verse}
      version={resolvedVersion}
      strongMode={strongMode}
      interlinearMode={interlinearMode}
      interlinearLocale={interlinearLocale}
      annotationId={annotationId}
      planEndChapter={planEndChapter}
      planEntity={planEntity}
      bookIntro={bookIntro}
      routeNavigation={routeNavigation}
    />
  )

  if (resolutionStatus === 'partial') {
    return (
      <Box className="overflow-hidden border-continuous flex-[1]">
        <BiblePartialReferenceNotice verseKeys={missingVerseKeys} />
        {content}
      </Box>
    )
  }

  return content
}

const parseJson = <T,>(value: string | undefined): T | undefined => {
  if (!value) return undefined
  try {
    return JSON.parse(value) as T
  } catch {
    return undefined
  }
}

const BibleScreen = () => {
  const params = useLocalSearchParams<{
    focusVerses?: string
    contextDisplayMode?: BibleContextDisplayMode
    isSelectionMode?: string
    isReadOnly?: string
    book?: string
    chapter?: string
    verse?: string
    version?: string
    strongMode?: StrongMode
    annotationId?: string
    planEndChapter?: string
    planId?: string
    readingSliceId?: string
    entitySliceId?: string
    bookIntro?: string
  }>()

  // Parse params from URL strings
  const focusVerses = parseJson<number[]>(params.focusVerses)
  const isSelectionMode = params.isSelectionMode || undefined
  const contextDisplayMode =
    params.contextDisplayMode || (params.isReadOnly === 'true' ? 'focused' : undefined)
  const book = parseJson<Book | number>(params.book)
  const chapter = params.chapter ? Number(params.chapter) : undefined
  const verse = params.verse ? Number(params.verse) : undefined
  const requestedVersion = params.version || undefined
  const strongMode = params.strongMode
  const annotationId = params.annotationId
  const planEndChapter = params.planEndChapter ? Number(params.planEndChapter) : undefined
  const { planId, readingSliceId, entitySliceId } = params
  const planEntity =
    planId && readingSliceId && entitySliceId
      ? { planId, readingSliceId, entitySliceId }
      : undefined

  return (
    <BibleRouteScreen
      input={{
        focusVerses,
        isSelectionMode,
        contextDisplayMode,
        book,
        chapter,
        verse,
        version: requestedVersion || '',
        strongMode,
        annotationId,
        planEndChapter,
        planEntity,
        ...(params.bookIntro === 'true' ? { bookIntro: true } : {}),
      }}
    />
  )
}

export default BibleScreen
