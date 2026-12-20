import type { TFunction } from 'i18next'
import { useDispatch, useSelector } from 'react-redux'
import { useOfflineResourceRegistry } from '~features/resources/useOfflineResourceRegistry'
import type { TranslationReadingProfile } from '~helpers/bibleVersions'
import useLanguage from '~helpers/useLanguage'
import type { RootState } from '~redux/modules/reducer'
import type { AppDispatch } from '~redux/store'
import {
  setExpandedBibleVersionSections,
  setFavoriteBibleVersions,
  setHiddenBibleVersionSections,
} from '~redux/modules/user/settings'
import { selectDefaultBibleVersion } from '~redux/selectors/user'
import {
  getDefaultExpandedVersionSections,
  getSeededFavoriteVersionIds,
  ORIGINAL_LANGUAGES_SECTION,
  toggleFavoriteVersion,
  toggleVersionSection,
} from './versionCatalog'

export const READING_PROFILE_LABEL_KEYS: Record<TranslationReadingProfile, string> = {
  'word-for-word': 'versionCatalog.style.wordForWord',
  balanced: 'versionCatalog.style.balanced',
  'thought-for-thought': 'versionCatalog.style.thoughtForThought',
  paraphrase: 'versionCatalog.style.paraphrase',
}

const displayNames = new Map<string, Intl.DisplayNames | null>()

// Hermes may lack Intl.DisplayNames: a language without a translated name then shows its code.
const getDisplayNames = (uiLanguage: string) => {
  if (!displayNames.has(uiLanguage)) {
    try {
      displayNames.set(uiLanguage, new Intl.DisplayNames([uiLanguage], { type: 'language' }))
    } catch {
      displayNames.set(uiLanguage, null)
    }
  }
  return displayNames.get(uiLanguage) ?? null
}

/** The name of a version's language, or of a section of the version selector. */
export const getVersionLanguageLabel = (t: TFunction, key: string, uiLanguage: string) => {
  if (key === ORIGINAL_LANGUAGES_SECTION) return t('versionCatalog.language.original')
  const translationKey = `versionCatalog.language.${key === 'he-grc' ? 'heGrc' : key}`
  const translated = t(translationKey)
  if (translated !== translationKey) return translated
  const name = getDisplayNames(uiLanguage)?.of(key)
  return name ? name.charAt(0).toLocaleUpperCase(uiLanguage) + name.slice(1) : key.toUpperCase()
}

const useDownloadedBibleVersionIds = () => {
  const resourceRegistry = useOfflineResourceRegistry()
  return [...resourceRegistry.resources.values()].flatMap(entry =>
    entry.resource.kind === 'bible' &&
    (entry.availability.status === 'available' || entry.availability.status === 'corrupt')
      ? [entry.resource.versionId]
      : []
  )
}

/** « Mes versions »: what the reader picked, else their default Bible and the downloaded ones. */
export const useFavoriteBibleVersions = () => {
  const dispatch = useDispatch<AppDispatch>()
  const stored = useSelector((state: RootState) => state.user.bible.settings.favoriteBibleVersions)
  const defaultVersionId = useSelector(selectDefaultBibleVersion)
  const downloadedVersionIds = useDownloadedBibleVersionIds()
  const favoriteVersionIds =
    stored ?? getSeededFavoriteVersionIds(defaultVersionId, downloadedVersionIds)

  return {
    favoriteVersionIds,
    isFavorite: (versionId: string) => favoriteVersionIds.includes(versionId),
    toggleFavorite: (versionId: string) =>
      dispatch(setFavoriteBibleVersions(toggleFavoriteVersion(favoriteVersionIds, versionId))),
  }
}

/** The sections of the version selector left unfolded. */
export const useExpandedBibleVersionSections = () => {
  const dispatch = useDispatch<AppDispatch>()
  const uiLanguage = useLanguage()
  const stored = useSelector(
    (state: RootState) => state.user.bible.settings.expandedBibleVersionSections
  )
  const expandedSections = stored ?? getDefaultExpandedVersionSections(uiLanguage)

  return {
    expandedSections,
    toggleSection: (key: string) =>
      dispatch(setExpandedBibleVersionSections(toggleVersionSection(expandedSections, key))),
  }
}

const NO_SECTIONS: string[] = []

/** The languages taken out of the version selector: hidden ones, so that a new one shows up. */
export const useHiddenBibleVersionSections = () => {
  const dispatch = useDispatch<AppDispatch>()
  const hiddenSections =
    useSelector((state: RootState) => state.user.bible.settings.hiddenBibleVersionSections) ??
    NO_SECTIONS

  return {
    hiddenSections,
    toggleHiddenSection: (key: string) =>
      dispatch(setHiddenBibleVersionSections(toggleVersionSection(hiddenSections, key))),
    showAllSections: () => dispatch(setHiddenBibleVersionSections([])),
  }
}
