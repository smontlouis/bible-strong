import { to } from 'await-to-js'
import React from 'react'
import { useQuery } from '@tanstack/react-query'
import { shallowEqual, useDispatch, useSelector } from 'react-redux'
import i18n from '~i18n'

import { cdnUrl } from '~helpers/firebase'
import { cacheImage, fetchPlan, updatePlans } from '~redux/modules/plan'
import { getPlanByIdSelector, getOngoingPlanByIdSelector } from '~redux/selectors/plan'

import { ComputedPlan, ComputedPlanItem, Plan, Status } from 'src/common/types'
import { RootState } from 'src/redux/modules/reducer'
import { getBook } from '~helpers/bibleBookCatalog'
import { toast } from '~helpers/toast'
import {
  defaultResourceAccess,
  type ResourceAccessRegistry,
} from '~features/resources/resourceAccess'
import { range } from '~helpers/range'
import verseToReference from '~helpers/verseToReference'
import { useDefaultBibleVersion } from '../../state/useDefaultBibleVersion'
import { VersionCode } from '~state/tabs'
import type { AppDispatch } from '~redux/store'
import { normalizeMeditationCollection } from './readingCalendar'
import {
  areOngoingPlansEqual,
  buildComputedPlan,
  buildComputedPlanItem,
  hasPlanParticipation,
} from './planProgress'

interface VerseContent {
  Pericope: {
    h1?: string
    h2?: string
    h3?: string
    h4?: string
  }
  Verset: string
  Texte: string
}

interface ChapterForPlanContent {
  title: string
  verses: VerseContent[]
  viewMore: {
    route: 'BibleView'
    params: {
      contextDisplayMode: 'focused'
      book: number
      chapter: number
      verse: number
    }
  }
}

interface ChapterForPlan {
  bookName: string
  chapters: ChapterForPlanContent[]
}

interface VerseForPlan {
  bookName: string
  verses: VerseContent[]
  viewMore?: {
    route: 'BibleView'
    params: {
      contextDisplayMode: 'focused'
      book: number
      chapter: number
      verse: number
      focusVerses: number[]
    }
  }
}

/**
 * Return computedPlan based on id
 * @param id
 */
export const useComputedPlan = (id: string): ComputedPlan | undefined => {
  // Use cached selectors to avoid recreating them on every render
  const selectPlanById = getPlanByIdSelector(id)
  const selectOngoingPlanById = getOngoingPlanByIdSelector(id)

  const plan = useSelector((state: RootState) => selectPlanById(state, id))
  const ongoingPlan = useSelector((state: RootState) => selectOngoingPlanById(state, id))

  if (!plan) {
    return
  }

  return buildComputedPlan(normalizeMeditationCollection(plan), ongoingPlan)
}

const compareMyPlans = (prev: Plan[], next: Plan[]) => {
  if (prev.length !== next.length) {
    return false
  }
  // Loop and compare lastUpdate field
  for (let i = 0; i < prev.length; i++) {
    if (prev[i]?.lastUpdate !== next[i]?.lastUpdate) {
      return false
    }
  }

  return true
}

/**
 * Return computed plan items for the plan list
 */
export const useComputedPlanItems = (): ComputedPlanItem[] => {
  const myPlans = useSelector((state: RootState) => state.plan.myPlans, compareMyPlans)
  const ongoingPlans = useSelector(
    (state: RootState) => state.plan.ongoingPlans,
    areOngoingPlansEqual
  )

  return myPlans.map(plan =>
    buildComputedPlanItem(
      plan,
      ongoingPlans.find(ongoingPlan => ongoingPlan.id === plan.id)
    )
  )
}

/**
 * Download ongoing plans to local
 */
export const useDownloadPlans = () => {
  const myPlans = useSelector((state: RootState) => state.plan.myPlans)
  const [isLoading, setIsLoading] = React.useState(false)
  const dispatch = useDispatch<AppDispatch>()
  const ongoingPlans = useSelector((state: RootState) => state.plan.ongoingPlans, shallowEqual)

  // Plans are read once, when the screen mounts.
  const downloadMissingPlans = React.useEffectEvent(async () => {
    const planNeedsToBeDownloaded = ongoingPlans.filter(
      plan => !myPlans.find(myPlan => myPlan.id === plan.id)
    )

    let err
    ;[err] = await to(
      Promise.all(
        planNeedsToBeDownloaded.map(async planToDownload => {
          setIsLoading(true)
          return dispatch(fetchPlan({ id: planToDownload.id })).unwrap()
        })
      )
    )

    setIsLoading(false)

    if (err) {
      toast.error('Impossible de télécharger vos plans, vérifiez votre connexion internet.')
    }
  })

  React.useEffect(() => {
    void downloadMissingPlans()
  }, [])

  return { isLoading }
}

/** Followed plans whose download is running, or failed during this session. */
const requestedFollowedPlans = new Set<string>()

/**
 * Download the content of followed plans this device does not have. Progress syncs between
 * devices but plan content is stored per device, and the home needs both to list the followed plans.
 * Unlike useDownloadPlans, it reacts to the sync arriving after mount, stays silent, and tries a
 * failing plan once per session.
 */
export const useDownloadFollowedPlans = () => {
  const dispatch = useDispatch<AppDispatch>()
  // A joined string keeps the selection stable between renders.
  const missingIds = useSelector((state: RootState) =>
    state.plan.ongoingPlans
      .filter(
        participation =>
          hasPlanParticipation(participation) &&
          !state.plan.myPlans.some(plan => plan.id === participation.id)
      )
      .map(participation => participation.id)
      .join(',')
  )

  React.useEffect(() => {
    if (!missingIds) return
    for (const id of missingIds.split(',')) {
      if (requestedFollowedPlans.has(id)) continue
      requestedFollowedPlans.add(id)
      dispatch(fetchPlan({ id }))
        .unwrap()
        // A downloaded plan may be needed again after a logout clears the local plans.
        .then(() => requestedFollowedPlans.delete(id))
        .catch(error => console.warn('[Plans] Could not download a followed plan', id, error))
    }
  }, [missingIds, dispatch])
}

// The home remounts its plans whenever its layout changes width; check for updates once a launch.
let plansUpdateRequested = false

/**
 * Update myplans
 */

export const useUpdatePlans = () => {
  const dispatch = useDispatch<AppDispatch>()
  React.useEffect(() => {
    if (plansUpdateRequested) return
    plansUpdateRequested = true
    dispatch(updatePlans())
  }, [dispatch])
}

/**
 * Transform 1|1-3 to ['1-1', '1-2', '1-3']
 * @param chapters
 */
const chapterStringToArray = (chapters: string) => {
  const [book, numberRange] = chapters.split('|')
  const [startChapter, endChapter] = numberRange.split('-').map(Number)

  return (
    endChapter
      ? range(startChapter, endChapter).map(n => `${book}-${n}`)
      : [`${book}-${startChapter}`]
  ).map(c => c.split('-'))
}

/**
 * Get verses, pericope, title for chapterSlice
 * @param chapters
 * @param version
 */
export const getChaptersForPlan = async (
  chapters: string,
  version: VersionCode,
  resourceAccess: ResourceAccessRegistry = defaultResourceAccess
): Promise<ChapterForPlan> => {
  const book = chapters.split('|').map(Number)[0]
  const bookName = getBook(book)?.Nom
    ? i18n.t(getBook(book)!.Nom)
    : i18n.t('Livre {{bookNumber}}', { bookNumber: book })
  const chaptersRange = chapterStringToArray(chapters)

  const pericope = await resourceAccess.bibleReading.loadPericope(version)

  const content: ChapterForPlanContent[] = await Promise.all(
    chaptersRange.map(async (cRange: string[]) => {
      const [, chapter] = cRange.map(Number)

      const chapterResult = await resourceAccess.bibleContent.loadChapter({
        version,
        book,
        chapter,
      })
      const verses = chapterResult.success && chapterResult.data ? chapterResult.data.verses : []
      const chapterContent: VerseContent[] = verses.map(v => ({
        Pericope: pericope?.[book]?.[chapter]?.[v.Verset] || {},
        Verset: `${v.Verset}`,
        Texte: v.Texte,
      }))

      return {
        title: `${i18n.t('Chapitre')} ${chapter}`,
        verses: chapterContent,
        viewMore: {
          route: 'BibleView',
          params: {
            contextDisplayMode: 'focused',
            book,
            chapter,
            verse: 1,
          },
        },
      }
    })
  )

  return { bookName, chapters: content }
}

export const useChapterToContent = (chapters: string) => {
  const version = useDefaultBibleVersion()
  const {
    data: content,
    isPending,
    isError,
  } = useQuery({
    queryKey: ['plan-chapters', version, chapters],
    queryFn: () => getChaptersForPlan(chapters, version),
    staleTime: Infinity,
  })
  const status: Status = isPending ? 'Pending' : isError ? 'Rejected' : 'Resolved'

  return { status, content }
}

/**
 * Get verses, pericope,  for verseSlice
 * @param verses
 * @param version
 */
export const getVersesForPlan = async (
  verses: string,
  version: VersionCode,
  resourceAccess: ResourceAccessRegistry = defaultResourceAccess
): Promise<VerseForPlan> => {
  const [book, rest] = verses.split('|')
  const bookName = verseToReference(verses, { isPlan: true })

  const [chapter, numberRange] = rest.split(':')
  const [startVerse, endVerse] = numberRange.split('-').map(Number)
  const versesRange: number[][] = (
    endVerse
      ? range(startVerse, endVerse).map(n => `${book}-${chapter}-${n}`)
      : [`${book}-${chapter}-${startVerse}`]
  ).map(c => c.split('-').map(Number))

  const pericope = await resourceAccess.bibleReading.loadPericope(version)

  const verseKeys = versesRange.map(
    ([bookNum, chapterNum, verse]) => `${bookNum}-${chapterNum}-${verse}`
  )
  const verseTexts = await resourceAccess.bibleContent.loadVerseTexts({ version, verseKeys })
  const content: VerseContent[] = versesRange.map((vRange: number[]) => {
    const [bookNum, chapterNum, verse] = vRange
    const text = verseTexts[`${bookNum}-${chapterNum}-${verse}`] ?? ''

    return {
      Pericope: pericope?.[book]?.[chapter]?.[verse] || {},
      Verset: `${verse}`,
      Texte: text,
    }
  })

  return {
    bookName,
    verses: content,
    viewMore: {
      route: 'BibleView',
      params: {
        contextDisplayMode: 'focused',
        book: Number(book),
        chapter: Number(chapter),
        verse: startVerse,
        // The whole passage in focus, not its first verse alone.
        focusVerses: versesRange.map(([, , verse]) => verse),
      },
    },
  }
}

export const useVersesToContent = (verses: string) => {
  const version = useDefaultBibleVersion()
  const {
    data: content,
    isPending,
    isError,
  } = useQuery({
    queryKey: ['plan-verses', version, verses],
    queryFn: () => getVersesForPlan(verses, version),
    staleTime: Infinity,
  })
  const status: Status = isPending ? 'Pending' : isError ? 'Rejected' : 'Resolved'

  return { status, content }
}

export const useFireStorage = (src?: string) => {
  const dispatch = useDispatch<AppDispatch>()
  const cachedUri = useSelector((state: RootState) => src && state.plan.images[src])
  const directImage = !!src && /^(https:\/\/|data:image\/png;base64,)/.test(src)
  const imageUrl = directImage ? src : src ? cachedUri || cdnUrl(`images/${src}.png`) : undefined

  // Keep the external Redux image cache synchronized with the requested source.
  // https://react.dev/learn/you-might-not-need-an-effect
  React.useEffect(() => {
    if (!src || !imageUrl || cachedUri || directImage) return
    dispatch(cacheImage({ id: src, value: imageUrl }))
  }, [src, imageUrl, cachedUri, directImage, dispatch])

  return imageUrl
}
