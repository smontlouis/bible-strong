import { getSimpleStrongModuleId } from '@bible-strong/resource-domain/strong-lexicon'
import { useConfirmDialog } from '~common/ConfirmDialog/useConfirmDialog'
import React, { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import FiltersHeader from '~common/FiltersHeader'
import Loading from '~common/Loading'
import MultipleChoiceFilterModal from '~common/MultipleChoiceFilterModal'
import SearchFilterModal from '~common/SearchFilterModal'
import { type SheetRef } from '~common/sheet'
import Box, { usePageBottomInset } from '~common/ui/Box'
import { twMerge } from '~common/ui/classNames'
import { ListSeparator } from '~common/ui/ListSection'
import Container from '~common/ui/Container'
import SectionList from '~common/ui/SectionList'
import DownloadableItem from './components/DownloadableItem'
import PicturePacksSection from './components/PicturePacksSection'
import StorageSummaryCard from './components/StorageSummaryCard'
import type { StatusFilter, LangFilter } from './components/FilterChipRow'
import DownloadSectionHeader from './components/DownloadSectionHeader'
import DownloadSubsectionHeader from './components/DownloadSubsectionHeader'
import DownloadManagementFooter from './components/DownloadManagementFooter'
import { DOWNLOAD_LIST_LAYOUT } from './components/downloadListLayout'
import { AvailableUpdatesSheet, AvailableUpdatesWidget } from './components/AvailableUpdatesWidget'
import { versions, type Version } from '~helpers/bibleVersions'
import { databases } from '~helpers/databases'
import {
  LANGUAGE_SPECIFIC_DBS,
  SHARED_DBS,
  FRENCH_ONLY_DBS,
  type DatabaseId,
  type ResourceLanguage,
} from '~helpers/databaseTypes'
import { offlineResourceRegistry } from '~features/resources/resourceAvailability'
import { useOfflineResourceRegistry } from '~features/resources/useOfflineResourceRegistry'
import { useStrongIndexLexiconModuleId } from '~features/resources/useStrongIndexLexicon'
import { resourceNeedsUpdate } from '~features/resources/availableUpdates'
import { useMarkAvailableUpdatesSeen } from '~features/resources/useAvailableUpdates'
import {
  createCommentaryDownloadItem,
  createOfflineCopyDownloadItem,
  createOfflineCopyDownloadPlan,
  dedupeDownloadItems,
} from '~helpers/downloadItemFactory'
import { createOfflineCopyId, parseOfflineCopyId } from '~helpers/offlineCopy'
import { useDownloadQueue } from '~helpers/useDownloadQueue'
import useLanguage from '~helpers/useLanguage'
import { toast } from '~helpers/toast'
import type { StrongBibleVersionId } from '~helpers/strongBiblePublications'
import type { StrongBibleSidecarAvailability } from '~helpers/strongBibleSidecar'
import {
  createDownloadedItemDeletionPlan,
  deleteDownloadedItem,
  type DownloadedItemDeletionPlan,
} from '~helpers/deleteDownloadedItem'
import { buildBibleVersionGroups } from './downloadVersionGroups'
import type { InterlinearSidecarAvailability } from '~helpers/interlinearBibleSidecar'
import { getBibleRelatedPublicationResources } from '~helpers/bibleRelatedPublications'
import type { StrongLexiconModuleAvailability } from '~helpers/strongLexiconModules'
import type { StrongLexiconModuleId } from '~helpers/strongLexiconPublications'
import { useResourceAccess } from '~features/resources/resourceAccess'
import { resourceIdentityFromOfflineCopy } from '~features/resources/resourceModel'
import useConnection from '~helpers/useConnection'
import ResourceUnavailableView from '~features/resources/ResourceUnavailableView'
import { usePicturePacks } from './usePicturePacks'
import { buildBibleItems, type UnifiedDownloadItem } from './downloadBibleItems'
import { getCommentaryCatalogForLanguage } from '@bible-strong/resource-catalog/commentaries'
import type { DictionaryWork } from '~features/resources/dictionaryAccess'
import {
  buildDownloadResourceSections,
  flattenDownloadSubsections,
  type DisplayDownloadItem,
  type DownloadResourceSection,
} from './downloadResourceSections'
// ---------------------------------------------------------------------------
// Unified section item type
// ---------------------------------------------------------------------------

type UnifiedItem = UnifiedDownloadItem

type UnifiedSection = DownloadResourceSection & { data: DisplayDownloadItem[] }

// ---------------------------------------------------------------------------
// Build unified sections
// ---------------------------------------------------------------------------

function buildDatabaseItems(
  lang: ResourceLanguage,
  includeLegacyDictionary: boolean
): UnifiedItem[] {
  const allDbs = databases(lang)
  return LANGUAGE_SPECIFIC_DBS.flatMap(dbId => {
    if (
      dbId === 'BIBLES' ||
      dbId === 'MHY' ||
      (!includeLegacyDictionary && dbId === 'DICTIONNAIRE') ||
      (lang === 'en' && FRENCH_ONLY_DBS.includes(dbId))
    ) {
      return []
    }
    const db = allDbs[dbId as keyof typeof allDbs]
    return db
      ? [
          {
            id: createOfflineCopyId({ kind: 'database', databaseId: dbId, language: lang }),
            name: db.name,
            subtitle: db.desc,
            estimatedSize: db.fileSize,
            lang: lang as 'fr' | 'en',
            searchText: `${db.name} ${db.desc} ${dbId}`.toLowerCase(),
          },
        ]
      : []
  })
}

function buildDictionaryItems(works: readonly DictionaryWork[]): UnifiedItem[] {
  return works.flatMap(work => {
    const identity = {
      kind: 'dictionary' as const,
      work: work.resource.work,
      resourceId: work.resourceId,
      language: work.resource.language,
    }
    try {
      const item = createOfflineCopyDownloadItem(identity)
      const name = work.authors[0] ? `${work.authors[0]} — ${work.title}` : work.title
      return [
        {
          id: item.id,
          name,
          subtitle: [work.description, work.edition].filter(Boolean).join(' · '),
          estimatedSize: item.estimatedSize,
          lang: work.resource.language,
          searchText: [work.title, work.abbreviation, work.source, ...work.authors]
            .join(' ')
            .toLocaleLowerCase(),
        },
      ]
    } catch {
      return []
    }
  })
}

function buildCommentaryItems(lang: ResourceLanguage): UnifiedItem[] {
  return getCommentaryCatalogForLanguage(lang).map(entry => {
    const identity = {
      kind: 'commentary' as const,
      resourceId: entry.publicationId,
      language: lang,
    }
    const item = createCommentaryDownloadItem(identity, entry.title)
    return {
      id: item.id,
      name: entry.title,
      subtitle: `${entry.author} · ${entry.rights}`,
      estimatedSize: item.estimatedSize,
      lang,
      searchText: [entry.title, entry.author, entry.shortName, entry.tradition, ...entry.tags]
        .join(' ')
        .toLocaleLowerCase(),
    }
  })
}

function buildStrongLexiconItems(
  lang: ResourceLanguage,
  t: (key: string, options?: Record<string, unknown>) => string
): UnifiedItem[] {
  return [
    ...[lang].map(locale => ({
      id: createOfflineCopyId({
        kind: 'strong-lexicon-module',
        moduleId: getSimpleStrongModuleId(locale),
      }),
      name: t(
        locale === 'fr'
          ? 'offlineSetup.resources.simpleLexiconFr'
          : 'offlineSetup.resources.simpleLexiconEn'
      ),
      subtitle: t('offlineSetup.option.simpleLexiconDescription'),
      estimatedSize: createOfflineCopyDownloadItem({
        kind: 'strong-lexicon-module',
        moduleId: getSimpleStrongModuleId(locale),
      }).estimatedSize,
      lang: locale,
      searchText: 'strong lexique simple grec hébreu français anglais',
    })),
    {
      id: createOfflineCopyId({ kind: 'strong-lexicon-module', moduleId: 'core' }),
      name: t('offlineSetup.resources.detailedLexicon'),
      parentItemId: createOfflineCopyId({
        kind: 'strong-lexicon-module',
        moduleId: getSimpleStrongModuleId(lang),
      }),
      subtitle: t('offlineSetup.option.strongLexiconDescription'),
      estimatedSize: createOfflineCopyDownloadItem({
        kind: 'strong-lexicon-module',
        moduleId: 'core',
      }).estimatedSize,
      lang: 'other',
      searchText: 'strong lexique grec hébreu core step morphology'.toLowerCase(),
    },
    {
      id: createOfflineCopyId({ kind: 'strong-lexicon-module', moduleId: 'resources' }),
      name: t('offlineSetup.resources.greekDictionary'),
      subtitle: t('offlineSetup.option.greekDictionaryDescription'),
      parentItemId: createOfflineCopyId({ kind: 'strong-lexicon-module', moduleId: 'core' }),
      estimatedSize: createOfflineCopyDownloadItem({
        kind: 'strong-lexicon-module',
        moduleId: 'resources',
      }).estimatedSize,
      lang: 'other',
      searchText: 'strong grec lsj tflsj ressources'.toLowerCase(),
    },
    {
      id: createOfflineCopyId({ kind: 'strong-lexicon-module', moduleId: 'entities' }),
      name: t('offlineSetup.resources.entities'),
      subtitle: t('offlineSetup.option.entitiesDescription'),
      parentItemId: createOfflineCopyId({ kind: 'strong-lexicon-module', moduleId: 'core' }),
      estimatedSize: createOfflineCopyDownloadItem({
        kind: 'strong-lexicon-module',
        moduleId: 'entities',
      }).estimatedSize,
      lang: 'other',
      searchText: 'strong entités bibliques personnes lieux groupes'.toLowerCase(),
    },
  ]
}

function buildSharedDatabaseItems(): UnifiedItem[] {
  const allDbs = databases('fr')
  return SHARED_DBS.filter(
    (dbId): dbId is Exclude<DatabaseId, 'BIBLES'> => dbId !== 'BIBLES' && dbId in allDbs
  ).map(dbId => {
    const db = allDbs[dbId as keyof typeof allDbs]
    return {
      id: createOfflineCopyId({ kind: 'database', databaseId: dbId, language: 'fr' }),
      name: db.name,
      subtitle: db.desc,
      estimatedSize: db.fileSize,
      lang: 'fr' as const,
      searchText: `${db.name} ${db.desc} ${dbId}`.toLowerCase(),
    }
  })
}

function buildAllSections(
  appLang: string,
  t: (key: string, options?: Record<string, unknown>) => string,
  dictionaryWorks: readonly DictionaryWork[]
): UnifiedSection[] {
  const allVersions = Object.values(versions) as Version[]
  const bibleGroups = new Map(
    buildBibleVersionGroups(allVersions, appLang).map(group => [
      group.key,
      buildBibleItems(group.versions, appLang, t),
    ])
  )
  const frenchDictionaries = dictionaryWorks.filter(work => work.resource.language === 'fr')
  const englishDictionaries = dictionaryWorks.filter(work => work.resource.language === 'en')
  const sharedStudyTools = buildSharedDatabaseItems()
  const sections = buildDownloadResourceSections({
    titles: {
      french: t('versionCatalog.language.fr'),
      english: t('versionCatalog.language.en'),
      original: t('downloads.language.original'),
      bibles: t('downloads.subsection.bibles'),
      commentaries: t('downloads.subsection.commentaries'),
      dictionaries: t('downloads.subsection.dictionaries'),
      studyTools: t('downloads.subsection.studyTools'),
      otherResources: t('downloads.subsection.otherResources'),
    },
    french: {
      studyTools: buildStrongLexiconItems('fr', t),
      bibles: bibleGroups.get('bible-fr') ?? [],
      commentaries: buildCommentaryItems('fr'),
      dictionaries: buildDictionaryItems(frenchDictionaries),
      otherResources: buildDatabaseItems('fr', frenchDictionaries.length === 0),
    },
    english: {
      studyTools: buildStrongLexiconItems('en', t),
      bibles: bibleGroups.get('bible-en') ?? [],
      commentaries: buildCommentaryItems('en'),
      dictionaries: buildDictionaryItems(englishDictionaries),
      otherResources: buildDatabaseItems('en', englishDictionaries.length === 0),
    },
    originalBibles: bibleGroups.get('bible-original') ?? [],
    sharedStudyTools,
  })

  return sections
    .filter(section => section.subsections.length > 0)
    .map(section => ({
      ...section,
      data: flattenDownloadSubsections(section.key, section.subsections),
    }))
}

// ---------------------------------------------------------------------------
// Hook: track downloaded state per item
// ---------------------------------------------------------------------------

function useDownloadedItems() {
  const registry = useOfflineResourceRegistry()
  const downloadedSet = new Set<string>()
  const invalidSet = new Set<string>()
  const needsUpdateSet = new Set<string>()
  const strongAvailability = new Map<StrongBibleVersionId, StrongBibleSidecarAvailability>()
  const interlinearAvailability = new Map<ResourceLanguage, InterlinearSidecarAvailability>()
  const strongLexiconAvailability = new Map<
    StrongLexiconModuleId,
    StrongLexiconModuleAvailability
  >()

  for (const entry of registry.resources.values()) {
    const { resource, availability } = entry
    if (
      availability.status === 'available' ||
      availability.status === 'corrupt' ||
      availability.status === 'outdated' ||
      availability.status === 'incompatible' ||
      availability.status === 'core-missing'
    ) {
      downloadedSet.add(entry.id)
    }
    if (availability.status === 'corrupt') invalidSet.add(entry.id)
    if (resourceNeedsUpdate(entry)) needsUpdateSet.add(entry.id)

    if (resource.kind === 'strong-bible-index') {
      strongAvailability.set(resource.versionId, availability as StrongBibleSidecarAvailability)
    } else if (resource.kind === 'interlinear-index') {
      interlinearAvailability.set(resource.language, availability as InterlinearSidecarAvailability)
    } else if (resource.kind === 'strong-lexicon-module') {
      strongLexiconAvailability.set(
        resource.moduleId,
        availability as StrongLexiconModuleAvailability
      )
    }
  }

  return {
    downloadedSet,
    invalidSet,
    needsUpdateSet,
    strongAvailability,
    interlinearAvailability,
    strongLexiconAvailability,
    isAvailabilityPending: false,
    isAvailabilityError: false,
    refreshDownloadedItems: () => offlineResourceRegistry.reconcileAll(),
  }
}

// ---------------------------------------------------------------------------
// Main screen component
// ---------------------------------------------------------------------------

const deleteDownloadBatch = async ({
  entries,
  refresh,
  onProgress,
}: {
  entries: { itemId: string; plan: DownloadedItemDeletionPlan }[]
  refresh: () => Promise<unknown>
  onProgress: (completed: number) => void
}) => {
  const deletedItemIds: string[] = []
  try {
    for (const { itemId, plan } of entries) {
      await deleteDownloadedItem(plan)
      deletedItemIds.push(itemId)
      onProgress(deletedItemIds.length)
    }
    await refresh()
    return { status: 'completed' as const, deletedItemIds }
  } catch {
    await refresh().catch(() => undefined)
    return { status: 'failed' as const, deletedItemIds }
  }
}

const DownloadsScreen = () => {
  const { t } = useTranslation()
  const confirmDeletion = useConfirmDialog()
  const lang = useLanguage()
  const resources = useResourceAccess()
  const isConnected = useConnection()
  const bottomInset = usePageBottomInset()
  const searchRef = React.useRef<SheetRef>(null)
  const statusRef = React.useRef<SheetRef>(null)
  const languageRef = React.useRef<SheetRef>(null)
  const updatesRef = React.useRef<SheetRef>(null)
  const dictionaryCatalogQuery = useQuery({
    queryKey: ['dictionary-download-catalog', isConnected],
    queryFn: () => resources.dictionary.listWorks?.() ?? [],
    networkMode: 'always',
    staleTime: Infinity,
    retry: false,
  })
  const { enqueue, clearCompleted } = useDownloadQueue()
  const strongIndexLexiconModuleId = useStrongIndexLexiconModuleId()
  useMarkAvailableUpdatesSeen()

  // Local state
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set())
  const [batchDeletionProgress, setBatchDeletionProgress] = useState<{
    completed: number
    total: number
  } | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<Set<StatusFilter>>(new Set())
  const [langFilter, setLangFilter] = useState<Set<LangFilter>>(new Set())
  const [collapsedSubsections, setCollapsedSubsections] = useState<Set<string>>(() => new Set())

  const {
    downloadedSet,
    invalidSet,
    needsUpdateSet,
    strongAvailability,
    interlinearAvailability,
    strongLexiconAvailability,
    isAvailabilityPending,
    isAvailabilityError,
    refreshDownloadedItems,
  } = useDownloadedItems()
  const picturePacks = usePicturePacks(!isConnected)
  const allSections = buildAllSections(lang, t, dictionaryCatalogQuery.data ?? [])
  const allSectionKeys = allSections.map(section => section.key).join(',')
  const collapseSourceKey = `${lang}:${allSectionKeys}`
  const getDefaultCollapsedSections = () =>
    new Set(allSections.filter(section => section.key !== lang).map(section => section.key))
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(
    getDefaultCollapsedSections
  )
  const [previousCollapseSourceKey, setPreviousCollapseSourceKey] = useState(collapseSourceKey)
  if (previousCollapseSourceKey !== collapseSourceKey) {
    setPreviousCollapseSourceKey(collapseSourceKey)
    setCollapsedSections(getDefaultCollapsedSections())
  }

  const itemNeedsUpdate = (item: UnifiedItem) => needsUpdateSet.has(item.id)

  const uniqueItems = Array.from(
    new Map(allSections.flatMap(section => section.data).map(item => [item.id, item])).values()
  )
  const itemsToUpdate = uniqueItems.filter(itemNeedsUpdate)

  const toggleCollapse = (sectionKey: string) => {
    setCollapsedSections(prev => {
      const next = new Set(prev)
      if (next.has(sectionKey)) next.delete(sectionKey)
      else next.add(sectionKey)
      return next
    })
  }

  const toggleSubsectionCollapse = (subsectionKey: string) => {
    setCollapsedSubsections(previous => {
      const next = new Set(previous)
      if (next.has(subsectionKey)) next.delete(subsectionKey)
      else next.add(subsectionKey)
      return next
    })
  }

  // When searching or filtering, expand all sections so results are visible
  const hasActiveFilters = searchQuery.length > 0 || statusFilter.size > 0 || langFilter.size > 0

  // Filtering logic
  const filteredSections = allSections
    .filter(section => langFilter.size === 0 || langFilter.has(section.key))
    .map(section => {
      const subsections = section.subsections
        .map(subsection => ({
          ...subsection,
          data: subsection.data.filter(item => {
            if (searchQuery && !item.searchText.includes(searchQuery.toLowerCase())) return false
            if (statusFilter.size > 0) {
              const isDownloaded = downloadedSet.has(item.id)
              if (
                statusFilter.has('downloaded') &&
                !statusFilter.has('notDownloaded') &&
                !isDownloaded
              )
                return false
              if (
                statusFilter.has('notDownloaded') &&
                !statusFilter.has('downloaded') &&
                isDownloaded
              )
                return false
            }
            return true
          }),
        }))
        .filter(subsection => subsection.data.length > 0)

      return {
        ...section,
        subsections,
        data: flattenDownloadSubsections(section.key, subsections),
      }
    })
    .filter(section => section.data.length > 0)

  // The pictures belong to no language: choosing one leaves them out.
  const filteredPacks = picturePacks.filter(
    pack =>
      langFilter.size === 0 &&
      pack.title.toLowerCase().includes(searchQuery.toLowerCase()) &&
      (statusFilter.size !== 1 || statusFilter.has('downloaded') === pack.isDownloaded)
  )

  // Build display sections: collapse items when section is collapsed (and no active filters)
  const displaySections = filteredSections.map(section => ({
    ...section,
    data:
      !hasActiveFilters && collapsedSections.has(section.key)
        ? []
        : section.data.filter(
            item =>
              item.startsSubsection ||
              hasActiveFilters ||
              !collapsedSubsections.has(`${section.key}:${item.subsectionKey}`)
          ),
  }))

  // Actions
  const toggleSelect = (itemId: string) => {
    if (batchDeletionProgress) return
    setSelectedItems(prev => {
      const next = new Set(prev)
      if (next.has(itemId)) next.delete(itemId)
      else next.add(itemId)
      return next
    })
  }

  const toggleSelectAll = (sectionData: UnifiedItem[]) => {
    if (batchDeletionProgress) return
    const allIds = sectionData.map(i => i.id)
    const allSelected = allIds.every(id => selectedItems.has(id))

    setSelectedItems(prev => {
      const next = new Set(prev)
      if (allSelected) {
        allIds.forEach(id => next.delete(id))
      } else {
        allIds.forEach(id => next.add(id))
      }
      return next
    })
  }

  const refreshInstalledStateAfterDeletion = async () => {
    clearCompleted()
  }

  const createDownloadPlanForId = (itemId: string) => {
    const identity = parseOfflineCopyId(itemId)
    if (!identity) throw new Error(`UNKNOWN_OFFLINE_COPY:${itemId}`)

    switch (identity.kind) {
      case 'strong-bible-index':
        return createOfflineCopyDownloadPlan(identity, {
          availabilityStatus: strongAvailability.get(identity.versionId)?.status ?? 'base-missing',
          strongIndexLexiconModuleId,
        })
      case 'interlinear-index':
        return createOfflineCopyDownloadPlan(identity, {
          availabilityStatus:
            interlinearAvailability.get(identity.language)?.status ?? 'base-missing',
        })
      case 'strong-lexicon-module':
        return createOfflineCopyDownloadPlan(identity, {
          isStrongLexiconCoreAvailable:
            strongLexiconAvailability.get('core')?.status === 'available',
        })
      case 'bible':
      case 'dictionary-directory':
      case 'study-links':
      case 'book-introductions':
      case 'chapter-introductions':
      case 'commentary':
      case 'database':
        return createOfflineCopyDownloadPlan(identity)
      case 'dictionary':
        return createOfflineCopyDownloadPlan(identity, {
          isDictionaryDirectoryAvailable:
            offlineResourceRegistry.isInstalled('dictionary-directory') &&
            !offlineResourceRegistry.get('dictionary-directory')?.updateAvailable,
        })
      case 'bible-pericope':
      case 'bible-red-words':
        throw new Error(`BIBLE_CHILD_RESOURCE_IS_NOT_MANAGED_SEPARATELY:${itemId}`)
    }
  }

  const selectedPacks = picturePacks.filter(pack => selectedItems.has(pack.id))
  const selectedResourceIds = Array.from(selectedItems).filter(
    id => !picturePacks.some(pack => pack.id === id)
  )

  const handleBatchDownload = () => {
    if (!isConnected) return
    const packs = selectedPacks.filter(pack => pack.canDownload)
    const items = dedupeDownloadItems(
      selectedResourceIds.flatMap(id => (downloadedSet.has(id) ? [] : createDownloadPlanForId(id)))
    )

    packs.forEach(pack => void pack.download())
    if (items.length > 0) enqueue(items)
    if (items.length > 0 || packs.length > 0) setSelectedItems(new Set())
  }

  const handleBatchDelete = () => {
    const packs = selectedPacks.filter(pack => pack.canDelete)
    const deletionEntries = selectedResourceIds.flatMap(itemId =>
      downloadedSet.has(itemId) ? [{ itemId, plan: createDownloadedItemDeletionPlan(itemId) }] : []
    )
    const count = deletionEntries.length + packs.length
    if (count === 0) return

    const deletesStrongSidecar = deletionEntries.some(
      ({ plan }) =>
        plan.kind === 'bible' &&
        plan.strongSidecar !== undefined &&
        downloadedSet.has(plan.strongSidecar.itemId)
    )
    const deletesInterlinearSidecar = deletionEntries.some(
      ({ plan }) =>
        plan.kind === 'bible' &&
        plan.interlinearSidecars?.some(sidecar => downloadedSet.has(sidecar.itemId))
    )
    const confirmation = deletesInterlinearSidecar
      ? t('downloads.deleteCountWithInterlinear', { count })
      : deletesStrongSidecar
        ? t('downloads.deleteCountWithStrong', { count })
        : t('downloads.deleteCount', { count })

    void confirmDeletion({
      title: t('Attention'),
      message: confirmation,
      cancelLabel: t('Non'),
      confirmLabel: t('Oui'),
      destructive: true,
    }).then(async confirmed => {
      if (!confirmed) return
      setBatchDeletionProgress({ completed: 0, total: count })
      const result = await deleteDownloadBatch({
        entries: deletionEntries,
        refresh: refreshInstalledStateAfterDeletion,
        onProgress: completed => setBatchDeletionProgress({ completed, total: count }),
      })
      const packResults = await Promise.allSettled(packs.map(pack => pack.remove()))
      packResults.forEach(({ status }, index) => {
        if (status === 'fulfilled') result.deletedItemIds.push(packs[index].id)
      })
      if (result.status === 'completed' && result.deletedItemIds.length === count) {
        setSelectedItems(new Set())
      } else {
        setSelectedItems(previous => {
          const remaining = new Set(previous)
          result.deletedItemIds.forEach(itemId => remaining.delete(itemId))
          return remaining
        })
        toast.error(t('downloads.deleteFailed'))
      }
      setBatchDeletionProgress(null)
    })
  }

  const handleDownloadItem = (item: UnifiedItem) => {
    if (!isConnected) return
    enqueue(createDownloadPlanForId(item.id))
  }

  const handleRedownloadItem = (item: UnifiedItem) => {
    if (!isConnected) return
    const deletionPlan = createDownloadedItemDeletionPlan(item.id, { bibleMode: 'replace' })
    void confirmDeletion({
      title: t('Attention'),
      message: t('downloads.redownloadConfirm'),
      cancelLabel: t('Non'),
      confirmLabel: t('Oui'),
      destructive: true,
    }).then(async confirmed => {
      if (!confirmed) return
      await deleteDownloadedItem(deletionPlan)
      await refreshInstalledStateAfterDeletion()
      handleDownloadItem(item)
    })
  }

  const handleUpdateItem = (item: UnifiedItem) => {
    if (!isConnected) return
    const deletionPlan = createDownloadedItemDeletionPlan(item.id, { bibleMode: 'replace' })
    const deletesStrongSidecar =
      deletionPlan.kind === 'bible' &&
      deletionPlan.strongSidecar !== undefined &&
      downloadedSet.has(deletionPlan.strongSidecar.itemId)
    const deletesInterlinearSidecar =
      deletionPlan.kind === 'bible' &&
      deletionPlan.interlinearSidecars?.some(sidecar => downloadedSet.has(sidecar.itemId))
    const confirmation = deletesInterlinearSidecar
      ? t('downloads.updateBibleWithInterlinearConfirm')
      : deletesStrongSidecar
        ? t('downloads.updateBibleWithStrongConfirm')
        : t('downloads.updateConfirm')

    void confirmDeletion({
      title: t('downloads.updateAvailable'),
      message: confirmation,
      cancelLabel: t('downloads.later'),
      confirmLabel: t('downloads.update'),
    }).then(confirmed => {
      if (confirmed) handleDownloadItem(item)
    })
  }

  const handleDownloadUpdates = () => {
    if (!isConnected) return
    enqueue(dedupeDownloadItems(itemsToUpdate.flatMap(item => createDownloadPlanForId(item.id))))
  }

  const handleDeleteItem = (item: UnifiedItem) => {
    const deletionPlan = createDownloadedItemDeletionPlan(item.id)
    const deletesStrongSidecar =
      deletionPlan.kind === 'bible' &&
      deletionPlan.strongSidecar !== undefined &&
      downloadedSet.has(deletionPlan.strongSidecar.itemId)
    const deletesInterlinearSidecar =
      deletionPlan.kind === 'bible' &&
      deletionPlan.interlinearSidecars?.some(sidecar => downloadedSet.has(sidecar.itemId))
    const confirmation = deletesInterlinearSidecar
      ? t('downloads.deleteBibleWithInterlinearConfirm')
      : deletesStrongSidecar
        ? t('downloads.deleteBibleWithStrongConfirm')
        : t('downloads.deleteConfirm')

    void confirmDeletion({
      title: t('Attention'),
      message: confirmation,
      cancelLabel: t('Non'),
      confirmLabel: t('Oui'),
      destructive: true,
    }).then(async confirmed => {
      if (!confirmed) return
      await deleteDownloadedItem(deletionPlan)
      await refreshInstalledStateAfterDeletion()
    })
  }

  const handleStatusToggle = (s: StatusFilter) => {
    setStatusFilter(prev => {
      const next = new Set(prev)
      if (next.has(s)) next.delete(s)
      else next.add(s)
      return next
    })
  }

  const handleLangToggle = (l: LangFilter) => {
    setLangFilter(prev => {
      const next = new Set(prev)
      if (next.has(l)) next.delete(l)
      else next.add(l)
      return next
    })
  }

  // Count downloadable/deletable in selection
  const hasDownloadable =
    selectedResourceIds.some(id => !downloadedSet.has(id)) ||
    selectedPacks.some(pack => pack.canDownload)
  const hasDeletable =
    selectedResourceIds.some(id => downloadedSet.has(id)) ||
    selectedPacks.some(pack => pack.canDelete)
  const statusOptions = [
    { value: 'downloaded' as const, label: t('downloads.filter.downloaded') },
    { value: 'notDownloaded' as const, label: t('downloads.filter.notDownloaded') },
  ]
  const languageOptions = [
    { value: 'fr' as const, label: t('versionCatalog.language.fr') },
    { value: 'en' as const, label: t('versionCatalog.language.en') },
    { value: 'other' as const, label: t('downloads.language.original') },
  ]
  const filterSummary = <T extends string>(
    selected: ReadonlySet<T>,
    options: readonly { value: T; label: string }[]
  ) => {
    if (selected.size === 0) return t('Tous')
    if (selected.size === 1) return options.find(option => selected.has(option.value))?.label
    return t('downloads.filter.selectedCount', { count: selected.size })
  }

  return (
    <Container className="bg-canvas">
      <FiltersHeader
        hasBackButton
        title={t('downloads.title')}
        onReset={() => {
          setSearchQuery('')
          setStatusFilter(new Set())
          setLangFilter(new Set())
        }}
        filters={[
          {
            key: 'search',
            icon: 'search',
            label: t('Rechercher'),
            value: searchQuery.trim() || undefined,
            active: Boolean(searchQuery.trim()),
            onPress: () => searchRef.current?.present(),
          },
          {
            key: 'status',
            icon: 'download-cloud',
            label: t('downloads.filter.status'),
            value: filterSummary(statusFilter, statusOptions),
            active: statusFilter.size > 0,
            onPress: () => statusRef.current?.present(),
          },
          {
            key: 'language',
            icon: 'globe',
            label: t('downloads.filter.language'),
            value: filterSummary(langFilter, languageOptions),
            active: langFilter.size > 0,
            onPress: () => languageRef.current?.present(),
          },
        ]}
      />

      {isAvailabilityPending ? (
        <Box className="overflow-hidden border-continuous flex-[1] items-center justify-center">
          <Loading />
        </Box>
      ) : isAvailabilityError ? (
        <ResourceUnavailableView
          title={t('downloads.availabilityUnavailable')}
          failure={{ cause: 'temporary-unavailable', recoveries: ['retry'] }}
          onRetry={() => void refreshDownloadedItems()}
        />
      ) : (
        <SectionList<DisplayDownloadItem, UnifiedSection>
          bg="canvas"
          sections={displaySections}
          keyExtractor={(item: DisplayDownloadItem) => item.occurrenceKey}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={{ paddingTop: 16, paddingBottom: 100 + bottomInset }}
          ListHeaderComponent={
            <>
              <StorageSummaryCard
                pictureBytes={picturePacks.reduce((total, pack) => total + pack.keptBytes, 0)}
              />
              <AvailableUpdatesWidget
                count={itemsToUpdate.length}
                onPress={() => updatesRef.current?.present()}
              />
              <PicturePacksSection
                packs={filteredPacks}
                forceExpanded={hasActiveFilters}
                selectedItems={selectedItems}
                onToggleSelect={toggleSelect}
              />
            </>
          }
          renderSectionHeader={({ section }) => {
            // Use the full (non-collapsed) data from filteredSections for counts
            const fullSection = filteredSections.find(s => s.key === section.key)
            const sectionItems = fullSection?.data || []
            const downloadedCount = sectionItems.filter(i => downloadedSet.has(i.id)).length
            const totalCount = sectionItems.length
            const isCollapsed = !hasActiveFilters && collapsedSections.has(section.key)

            return (
              <DownloadSectionHeader
                title={section.title}
                isCollapsed={isCollapsed}
                onToggleCollapse={() => toggleCollapse(section.key)}
                downloadedCount={downloadedCount}
                totalCount={totalCount}
              />
            )
          }}
          renderItem={({ item, index, section }) => {
            const isDownloaded = downloadedSet.has(item.id)
            const identity = parseOfflineCopyId(item.id)
            if (!identity) return null
            const subsectionItems = item.startsSubsection
              ? (section.subsections.find(({ key }) => key === item.subsectionKey)?.data ?? [])
              : []
            const subsectionCollapseKey = `${section.key}:${item.subsectionKey}`
            const isSubsectionCollapsed =
              !hasActiveFilters && collapsedSubsections.has(subsectionCollapseKey)
            const isNestedDependency = item.parentItemId !== undefined
            const isFirst = index === 0
            const isLast = index === section.data.length - 1
            const bibleVersionId = identity.kind === 'bible' ? identity.versionId : undefined
            const resourceIdentity = resourceIdentityFromOfflineCopy(identity)
            const relatedResources = bibleVersionId
              ? getBibleRelatedPublicationResources(bibleVersionId)
              : undefined

            // Each item is one slice of its section's card: the first and the last round it.
            return (
              <Box
                className={twMerge(
                  'border-continuous mx-[20px] bg-surface',
                  isFirst && 'rounded-t-[16px] overflow-hidden',
                  isLast && 'rounded-b-[16px] overflow-hidden mb-[22px]'
                )}
              >
                {!isFirst && (item.startsSubsection || !isNestedDependency) && (
                  <ListSeparator
                    inset={
                      item.startsSubsection
                        ? DOWNLOAD_LIST_LAYOUT.cardPaddingHorizontal
                        : DOWNLOAD_LIST_LAYOUT.itemTextInset
                    }
                  />
                )}
                {item.startsSubsection && (
                  <DownloadSubsectionHeader
                    title={item.subsectionTitle}
                    isCollapsed={isSubsectionCollapsed}
                    downloadedCount={
                      subsectionItems.filter(subsectionItem => downloadedSet.has(subsectionItem.id))
                        .length
                    }
                    totalCount={subsectionItems.length}
                    allSelected={subsectionItems.every(subsectionItem =>
                      selectedItems.has(subsectionItem.id)
                    )}
                    onToggleSelectAll={() => toggleSelectAll(subsectionItems)}
                    onToggleCollapse={() => toggleSubsectionCollapse(subsectionCollapseKey)}
                  />
                )}
                {item.startsSubsection && !isSubsectionCollapsed && (
                  <ListSeparator inset={DOWNLOAD_LIST_LAYOUT.itemTextInset} />
                )}
                {!isSubsectionCollapsed && (
                  <DownloadableItem
                    itemId={item.id}
                    relatedResources={relatedResources}
                    name={item.name}
                    subtitle={item.subtitle}
                    estimatedSize={item.estimatedSize}
                    isSelectMode
                    isSelected={selectedItems.has(item.id)}
                    onToggleSelect={() => toggleSelect(item.id)}
                    onDownload={() => handleDownloadItem(item)}
                    onDelete={() => handleDeleteItem(item)}
                    onRedownload={() => handleRedownloadItem(item)}
                    onUpdate={() => handleUpdateItem(item)}
                    isDownloaded={isDownloaded}
                    isDefault={false}
                    needsUpdate={itemNeedsUpdate(item)}
                    isInvalid={invalidSet.has(item.id)}
                    variant={isNestedDependency ? 'dependency' : 'standard'}
                    onlineAccessStatus={
                      resourceIdentity
                        ? resources.capabilities.getOnlineAccess(resourceIdentity).status
                        : 'unsupported'
                    }
                    downloadsDisabled={!isConnected}
                  />
                )}
              </Box>
            )
          }}
        />
      )}

      <SearchFilterModal
        ref={searchRef}
        title={t('Rechercher')}
        placeholder={t('downloads.search')}
        value={searchQuery}
        onChange={setSearchQuery}
      />
      <MultipleChoiceFilterModal
        ref={statusRef}
        title={t('downloads.filter.status')}
        selectedValues={[...statusFilter]}
        options={statusOptions}
        onToggle={handleStatusToggle}
      />
      <MultipleChoiceFilterModal
        ref={languageRef}
        title={t('downloads.filter.language')}
        selectedValues={[...langFilter]}
        options={languageOptions}
        onToggle={handleLangToggle}
      />
      <AvailableUpdatesSheet
        sheetRef={updatesRef}
        items={itemsToUpdate}
        disabled={!isConnected}
        onDownload={handleDownloadUpdates}
      />

      {/* Bottom bars */}
      {!isAvailabilityPending && !isAvailabilityError && (
        <DownloadManagementFooter
          selectedCount={selectedItems.size}
          hasDownloadable={hasDownloadable}
          hasDeletable={hasDeletable}
          onDownload={handleBatchDownload}
          onDelete={handleBatchDelete}
          downloadsDisabled={!isConnected}
          deletionProgress={batchDeletionProgress}
        />
      )}
    </Container>
  )
}

export default DownloadsScreen
