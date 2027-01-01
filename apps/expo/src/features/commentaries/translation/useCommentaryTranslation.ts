import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useAtom, useAtomValue } from 'jotai/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  canTranslateCommentary,
  isPublicDomain,
} from '@bible-strong/resource-catalog/commentary-translation'
import type { CommentaryCatalogEntry } from '@bible-strong/resource-catalog/commentaries'
import { getLanguage } from '~i18n'
import { heldPremiumAtom, isPremiumHere } from '~features/premium/heldPremium'
import { premiumStatusAtom } from '~features/premium/premiumStatus'
import { usePremiumOffered } from '~features/premium/premiumVisibility'
import { trackAnalyticsEvent } from '~helpers/analytics'
import atomWithAsyncStorage from '~helpers/atomWithAsyncStorage'
import { isLikelyOfflineAfterFailure } from '~helpers/useConnection'
import useLogin from '~helpers/useLogin'
import { loadTranslation, TranslationError, translationUrl } from './translationService'

/**
 * The commentaries this reader wants in their language, as `<publication>:<language>`: once asked
 * for, the sections that follow come translated, until they ask for the original.
 */
export const translatedCommentariesAtom = atomWithAsyncStorage<string[]>(
  'translatedCommentaries',
  []
)

export type TranslationTrouble = 'offline' | 'limit' | 'other'
class Untranslated extends Error {
  constructor(readonly trouble: TranslationTrouble) {
    super(trouble)
  }
}
const troubleOf = async (error: unknown): Promise<TranslationTrouble> => {
  if (error instanceof TranslationError) return error.status === 503 ? 'limit' : 'other'
  return (await isLikelyOfflineAfterFailure()) ? 'offline' : 'other'
}

export type CommentaryTranslation = {
  /** `locked`: Premium opens it. `original`: it can be asked for. */
  state: 'locked' | 'original' | 'translating' | 'translated' | 'failed'
  /** What is read now: the original until the translation is there. */
  content: string
  /** How much of a long section is done, from 0 to 1. */
  progress?: number
  trouble?: TranslationTrouble
  /** What the licence of the work asks to be told, unless it is in the public domain. */
  rights?: string
  translate: () => void
  showOriginal: () => void
}

/**
 * A section of a commentary in the language of the application. `undefined` where there is nothing
 * to offer: it is in that language already, its rights do not allow it, or Premium is not sold here.
 */
export const useCommentaryTranslation = ({
  entry,
  language,
  book,
  chapter,
  section,
}: {
  entry?: CommentaryCatalogEntry
  language: 'fr' | 'en'
  book: number
  chapter: number
  section?: { id: string; content: string }
}): CommentaryTranslation | undefined => {
  // Read through the hook, so that the button follows a change of language.
  useTranslation()
  const target = getLanguage()
  const router = useRouter()
  const { isLogged, user } = useLogin()
  const premium = isPremiumHere(
    useAtomValue(premiumStatusAtom),
    useAtomValue(heldPremiumAtom),
    isLogged ? user.id : null
  )
  const sold = usePremiumOffered()
  const [wanted, setWanted] = useAtom(translatedCommentariesAtom)
  const [progress, setProgress] = useState<{ url: string; share: number }>()

  const url =
    entry && section && canTranslateCommentary(entry, language, target)
      ? translationUrl({
          target,
          commentary: entry.publicationId,
          source: language,
          book,
          chapter,
          sectionId: section.id,
        })
      : undefined
  const choice = `${entry?.publicationId}:${language}`
  const asked = premium && wanted.includes(choice)

  const query = useQuery({
    queryKey: ['commentary-translation', url],
    queryFn: async ({ signal }) => {
      const since = Date.now()
      const told = (failure?: TranslationTrouble) =>
        trackAnalyticsEvent('commentary_translated', {
          commentary: entry!.publicationId,
          from: language,
          to: target,
          seconds: Math.round((Date.now() - since) / 1000),
          failure,
        })
      try {
        const translated = await loadTranslation(url!, signal, ({ done, total }) =>
          setProgress({ url: url!, share: total ? done / total : 0 })
        )
        void told()
        return translated
      } catch (error) {
        if (signal.aborted) throw error
        const trouble = await troubleOf(error)
        void told(trouble)
        throw new Untranslated(trouble)
      }
    },
    enabled: !!url && asked,
    staleTime: Infinity,
    retry: false,
    networkMode: 'always',
  })

  if (!url || !section || !entry || !(premium || sold)) return undefined
  const want = (on: boolean) =>
    setWanted(before => [...before.filter(one => one !== choice), ...(on ? [choice] : [])])
  const state = !premium
    ? 'locked'
    : !asked
      ? 'original'
      : query.data
        ? 'translated'
        : query.isError && !query.isFetching
          ? 'failed'
          : 'translating'
  return {
    state,
    content: state === 'translated' && query.data ? query.data.content : section.content,
    progress: progress?.url === url && progress.share > 0 ? progress.share : undefined,
    trouble: query.error instanceof Untranslated ? query.error.trouble : 'other',
    rights: isPublicDomain(entry) ? undefined : entry.rights,
    translate: () => {
      if (!premium) {
        router.push({
          pathname: '/premium',
          params: { from: 'commentary', door: 'commentary_translation' },
        })
        return
      }
      if (asked) void query.refetch()
      else want(true)
    },
    showOriginal: () => want(false),
  }
}
