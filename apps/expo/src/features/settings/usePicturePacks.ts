import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { IS_DESKTOP } from '~desktop/isDesktop'
import {
  keepAllSeries,
  keptSoundBytes,
  removeAllSeries,
  syncKidsFiles,
  useAllDownloads,
} from '~features/kids/kidsFiles'
import { useKidsCatalog } from '~features/kids/useKidsCatalog'
import { useEntityPortraitCatalog } from '~features/lexique/entityPortraitManifest'
import {
  ENTITY_PORTRAIT_PACK_BYTES_PER_PICTURE,
  removeEntityPortraitPack,
  requestEntityPortraitPack,
  syncEntityPortraitPack,
  useEntityPortraitPack,
  useEntityPortraitPackProgress,
} from '~features/lexique/entityPortraitPack'
import { getEntityPortraitPictures } from '~features/lexique/entityPortraits'

/**
 * Pictures kept for reading without a network. They belong to no language and are no Resource
 * (ADR-0089, ADR-0133), so they have a section of their own beside the lists of Resources.
 */
export interface PicturePack {
  id: string
  title: string
  subtitle: string
  keptBytes: number
  isDownloaded: boolean
  canDownload: boolean
  canDelete: boolean
  /** From 0 to 1 while the pack comes. */
  progress?: number
  download: () => unknown
  remove: () => Promise<unknown>
}

const useMegabytes = () => {
  const { t } = useTranslation()
  return (bytes: number) =>
    t('downloads.size.mb', { value: Math.max(1, Math.round(bytes / 1_000_000)) })
}

/** The portraits of the biblical entities: every portrait and stage in two sizes. */
const usePortraitPack = (downloadsDisabled: boolean): PicturePack | undefined => {
  const { t } = useTranslation()
  const megabytes = useMegabytes()
  const catalog = useEntityPortraitCatalog()
  const pack = useEntityPortraitPack()
  const isSyncing = useEntityPortraitPackProgress().status === 'syncing'
  const total = useMemo(() => (catalog ? getEntityPortraitPictures(catalog).length : 0), [catalog])

  // Opening the screen resumes a pack left incomplete.
  useEffect(() => {
    if (pack.requested && !downloadsDisabled) void syncEntityPortraitPack()
  }, [pack.requested, downloadsDisabled])

  if (!total) return undefined

  const done = Math.min(pack.hashes.length, total)
  const size = megabytes(total * ENTITY_PORTRAIT_PACK_BYTES_PER_PICTURE)
  return {
    id: 'pictures:portraits',
    title: t('downloads.portraitPack.title'),
    subtitle: !pack.requested
      ? t('downloads.portraitPack.offer', { size })
      : isSyncing
        ? t('downloads.portraitPack.progress', { done, total })
        : done < total
          ? t('downloads.portraitPack.incomplete', { done, total })
          : t('downloads.portraitPack.done', { size }),
    keptBytes: done * ENTITY_PORTRAIT_PACK_BYTES_PER_PICTURE,
    isDownloaded: pack.requested && done === total,
    canDownload: !pack.requested,
    canDelete: pack.requested,
    progress: isSyncing ? done / total : undefined,
    download: requestEntityPortraitPack,
    remove: removeEntityPortraitPack,
  }
}

/** The pictures of the children's stories: each series also has its own button, on its page. */
const useKidsPack = (downloadsDisabled: boolean): PicturePack | undefined => {
  const { t } = useTranslation()
  const megabytes = useMegabytes()
  // The index says which pictures there are.
  const { data: catalog } = useKidsCatalog()
  const { state, asked, done, total, bytes, keptBytes } = useAllDownloads()
  // The voices come with each series, or as they are heard: they go with the rest.
  const [voiceBytes, setVoiceBytes] = useState(0)
  useEffect(() => {
    keptSoundBytes().then(setVoiceBytes, () => undefined)
  }, [keptBytes])

  useEffect(() => {
    if (catalog && asked && !downloadsDisabled) void syncKidsFiles()
  }, [catalog, asked, downloadsDisabled])

  if (!catalog || !total) return undefined

  const isDownloaded = state === 'here'
  return {
    id: 'pictures:kids',
    title: t('downloads.kidsPack.title'),
    subtitle: isDownloaded
      ? t('downloads.kidsPack.done', { size: megabytes(bytes) })
      : asked
        ? t('downloads.kidsPack.progress', { done: megabytes(keptBytes), total: megabytes(bytes) })
        : keptBytes
          ? t('downloads.kidsPack.partial', { done: megabytes(keptBytes), total: megabytes(bytes) })
          : t('downloads.kidsPack.offer', { size: megabytes(bytes) }),
    keptBytes: keptBytes + voiceBytes,
    isDownloaded,
    canDownload: !asked && !isDownloaded,
    canDelete: asked || keptBytes + voiceBytes > 0,
    progress: asked && !isDownloaded ? done / total : undefined,
    download: keepAllSeries,
    remove: removeAllSeries,
  }
}

const useNativePicturePacks = (downloadsDisabled: boolean): PicturePack[] =>
  [usePortraitPack(downloadsDisabled), useKidsPack(downloadsDisabled)].filter(
    pack => pack !== undefined
  )

/** The desktop app shows pictures through the webview's cache, as the browser does (ADR-0089). */
export const usePicturePacks = IS_DESKTOP ? (): PicturePack[] => [] : useNativePicturePacks
