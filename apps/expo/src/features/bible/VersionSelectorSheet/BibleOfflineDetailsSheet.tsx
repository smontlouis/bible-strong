import { useConfirmDialog } from '~common/ConfirmDialog/useConfirmDialog'
import { useTheme } from '~themes/ThemeProvider'
import { getDefaultStore } from 'jotai/vanilla'
import React from 'react'
import { Platform, StyleSheet, Switch } from 'react-native'
import { useTranslation } from 'react-i18next'
import { SheetScrollView, type SheetRef } from '~common/sheet'
// A popover beside its button on the desktop app; the same sheet on mobile.
import Sheet from '~common/ContextualPanel/ContextualSheet'
import Box, { TouchableBox } from '~common/ui/Box'
import IconTile from '~common/ui/IconTile'
import SheetWell, { useSheetWellColor } from '~common/ui/SheetWell'
import Button from '~common/ui/Button'
import { FeatherIcon } from '~common/ui/Icon'
import Progress from '~common/ui/Progress'
import Text from '~common/ui/Text'
import { getBooksForCanon } from '~helpers/bibleBookCatalog'
import { getVersionCreditLine } from '~helpers/bibleVersionRights'
import type { Version } from '~helpers/bibleVersions'
import {
  createBibleDownloadItem,
  createInterlinearSidecarDownloadPlan,
  createStrongSidecarDownloadPlan,
} from '~helpers/downloadItemFactory'
import { downloadManager } from '~helpers/downloadManager'
import { createOfflineCopyId } from '~helpers/offlineCopyId'
import { getMobileResourceCatalogEntry } from '~helpers/mobileResourceCatalog'
import {
  isStrongCapableBibleVersion,
  type StrongBibleVersionId,
} from '~helpers/strongBiblePublications'
import { isInterlinearCapableBibleVersion } from '~helpers/interlinearBiblePublications'
import {
  createDownloadedItemDeletionPlan,
  deleteDownloadedItem,
} from '~helpers/deleteDownloadedItem'
import { useDownloadItemStatus } from '~helpers/useDownloadQueue'
import { getDownloadItemProgress } from '~state/downloadQueue'
import { bibleDataRefreshSignalAtom } from '~state/app'
import { useOfflineResourceState } from '~features/resources/useOfflineResourceRegistry'
import { useStrongIndexLexiconModuleId } from '~features/resources/useStrongIndexLexicon'
import useConnection from '~helpers/useConnection'
import { getAppResourceLanguage } from '~i18n'
import { BibleCover } from '../BibleCover'
import { VersionFavoriteButton, VersionReadingStyle, VersionRightsDetails } from '../VersionDetails'
import { VersionTagLine } from '../VersionTags'
const megabyteFormatters = new Map<string, Intl.NumberFormat>()

const formatMegabyteValue = (bytes: number, language: string) => {
  let formatter = megabyteFormatters.get(language)
  if (!formatter) {
    formatter = new Intl.NumberFormat(language, { maximumFractionDigits: 1 })
    megabyteFormatters.set(language, formatter)
  }
  return formatter.format(bytes / 1_000_000)
}

type Props = {
  sheetRef: React.RefObject<SheetRef | null>
  version?: Version & { displayName?: string }
}

const BibleOfflineDetailsSheet = ({ sheetRef, version }: Props) => {
  const { t, i18n } = useTranslation()
  const confirmDeletion = useConfirmDialog()
  const theme = useTheme()
  const sheetWellColor = useSheetWellColor()
  const isConnected = useConnection()
  const versionId = version?.id
  const bibleId = versionId ? createOfflineCopyId({ kind: 'bible', versionId }) : undefined
  const strongVersionId =
    versionId && isStrongCapableBibleVersion(versionId)
      ? (versionId as StrongBibleVersionId)
      : undefined
  const strongId = strongVersionId
    ? createOfflineCopyId({ kind: 'strong-bible-index', versionId: strongVersionId })
    : undefined
  const interlinearLocale = getAppResourceLanguage()
  const hasInterlinearIndex = Boolean(versionId && isInterlinearCapableBibleVersion(versionId))
  const interlinearId = hasInterlinearIndex
    ? createOfflineCopyId({
        kind: 'interlinear-index',
        versionId: 'BHG',
        language: interlinearLocale,
      })
    : undefined
  const bibleQueue = useDownloadItemStatus(bibleId)
  const strongQueue = useDownloadItemStatus(strongId)
  const interlinearQueue = useDownloadItemStatus(interlinearId)
  const bibleResourceState = useOfflineResourceState(bibleId)
  const strongResourceState = useOfflineResourceState(strongId)
  const lexiconModuleId = useStrongIndexLexiconModuleId()
  const interlinearResourceState = useOfflineResourceState(interlinearId)
  const [indexChoice, setIndexChoice] = React.useState({
    versionId,
    enabled: Boolean(strongVersionId || hasInterlinearIndex),
  })
  const includeIndex =
    indexChoice.versionId === versionId
      ? indexChoice.enabled
      : Boolean(strongVersionId || hasInterlinearIndex)

  if (!version || !versionId || !bibleId) return null

  const bibleInstalled = bibleResourceState
    ? bibleResourceState.availability.status === 'available'
    : undefined
  const strongInstalled = strongVersionId
    ? strongResourceState?.availability.status === 'available'
    : undefined
  const strongPresent = strongVersionId
    ? strongResourceState?.availability.status === 'available' ||
      strongResourceState?.availability.status === 'incompatible' ||
      strongResourceState?.availability.status === 'corrupt'
    : false
  const interlinearInstalled = hasInterlinearIndex
    ? interlinearResourceState?.availability.status === 'available'
    : undefined
  const indexInstalled = strongVersionId ? strongInstalled : interlinearInstalled
  const indexPresent = strongVersionId ? strongPresent : interlinearInstalled === true
  const bibleArtifact = getMobileResourceCatalogEntry(bibleId)
  const strongArtifact = strongId ? getMobileResourceCatalogEntry(strongId) : undefined
  const interlinearArtifact = interlinearId
    ? getMobileResourceCatalogEntry(interlinearId)
    : undefined
  const indexArtifact = strongArtifact ?? interlinearArtifact
  const lexiconArtifact =
    strongVersionId && lexiconModuleId
      ? getMobileResourceCatalogEntry(
          createOfflineCopyId({ kind: 'strong-lexicon-module', moduleId: lexiconModuleId })
        )
      : undefined
  const indexId = strongId ?? interlinearId
  const activeQueue = [bibleQueue, strongQueue, interlinearQueue].find(state =>
    state ? ['queued', 'downloading', 'inserting'].includes(state.status) : false
  )
  const failedQueue = [bibleQueue, strongQueue, interlinearQueue].find(
    state => state?.status === 'failed'
  )
  const progress = activeQueue ? getDownloadItemProgress(activeQueue) : 0
  const availabilityReady =
    bibleResourceState !== undefined &&
    (!strongVersionId || strongResourceState !== undefined) &&
    (!hasInterlinearIndex || interlinearResourceState !== undefined)
  const languageKey = version.language === 'he-grc' ? 'heGrc' : version.language
  const languageLabel = t(`versionCatalog.language.${languageKey}`)
  const creditLine = getVersionCreditLine(version, t)
  const bookCount = getBooksForCanon(version.canonId ?? 'protestant-66').length
  const formatSize = (bytes: number) =>
    t('downloads.size.mb', {
      value: formatMegabyteValue(bytes, i18n.language),
    })
  const selectedArchiveBytes =
    bibleArtifact.archiveBytes +
    (includeIndex && indexArtifact
      ? indexArtifact.archiveBytes + (lexiconArtifact?.archiveBytes ?? 0)
      : 0)
  const shouldDownloadIndex =
    bibleInstalled === true &&
    Boolean(strongVersionId || hasInterlinearIndex) &&
    !indexInstalled &&
    includeIndex
  const indexMark = strongVersionId ? 'S' : hasInterlinearIndex ? 'I' : undefined
  // Georgia on iOS, macOS and Windows; Android has none.
  const serifFontFamily = Platform.OS === 'android' ? 'serif' : 'Georgia'

  const refreshInstalledState = () => {
    const store = getDefaultStore()
    store.set(bibleDataRefreshSignalAtom, current => current + 1)
  }

  const downloadBible = () => {
    if (!isConnected) return
    downloadManager.enqueue([createBibleDownloadItem(versionId)])
  }

  const downloadBibleAndIndex = () => {
    if (!isConnected) return
    if (strongVersionId) {
      downloadManager.enqueue(
        createStrongSidecarDownloadPlan(
          strongVersionId,
          bibleInstalled === false
            ? 'base-missing'
            : strongResourceState?.availability.status === 'core-missing' ||
                strongResourceState?.availability.status === 'outdated'
              ? 'missing'
              : (strongResourceState?.availability.status ?? 'base-missing'),
          lexiconModuleId
        )
      )
      return
    }
    if (hasInterlinearIndex) {
      downloadManager.enqueue(
        createInterlinearSidecarDownloadPlan(
          interlinearLocale,
          bibleInstalled === false ? 'base-missing' : 'missing'
        )
      )
    }
  }

  const removeBible = () => {
    void confirmDeletion({
      title: t('Attention'),
      message: t(
        indexPresent
          ? strongVersionId
            ? 'bibleOfflineDetails.removeBibleWithStrongConfirm'
            : 'bibleOfflineDetails.removeBibleWithInterlinearConfirm'
          : 'downloads.deleteConfirm'
      ),
      cancelLabel: t('Non'),
      confirmLabel: t('Oui'),
      destructive: true,
    }).then(async confirmed => {
      if (!confirmed) return
      await deleteDownloadedItem(createDownloadedItemDeletionPlan(bibleId))
      refreshInstalledState()
    })
  }

  const cancelDownload = () => {
    if (bibleQueue && ['queued', 'downloading', 'inserting'].includes(bibleQueue.status)) {
      downloadManager.cancel(bibleId)
    }
    if (
      indexId &&
      (strongQueue || interlinearQueue) &&
      ['queued', 'downloading', 'inserting'].includes((strongQueue ?? interlinearQueue)!.status)
    ) {
      downloadManager.cancel(indexId)
    }
  }

  return (
    <Sheet ref={sheetRef}>
      <SheetScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 22, paddingBottom: 32 }}
      >
        <Box className="overflow-visible border-continuous flex-row items-center gap-[16px]">
          <BibleCover version={version.id} size="small" />
          <Box className="overflow-visible border-continuous flex-[1] gap-[6px]">
            <Box className="overflow-visible border-continuous flex-row items-center">
              <Text className="flex-[1] text-[22px] font-semibold" numberOfLines={2}>
                {version.displayName || version.name}
              </Text>
              {/* The star's touch area goes past the line, without making it taller */}
              <Box className="overflow-visible border-continuous my-[-10px] mr-[-11px]">
                <VersionFavoriteButton versionId={version.id} />
              </Box>
            </Box>
            <VersionTagLine
              version={version}
              strong={Boolean(strongVersionId)}
              interlinear={hasInterlinearIndex}
            />
            {!!creditLine && <Text className="text-grey text-[13px]">{creditLine}</Text>}
          </Box>
        </Box>

        <Box
          className="border-continuous overflow-hidden flex-row mt-[22px] py-[14px] border-separator"
          style={{
            borderTopWidth: StyleSheet.hairlineWidth,
            borderBottomWidth: StyleSheet.hairlineWidth,
          }}
        >
          <Box className="overflow-hidden border-continuous flex-[1] items-center gap-[4px]">
            <Text className="text-grey text-[12px]">{t('bibleOfflineDetails.language')}</Text>
            <Text className="text-[15px] font-semibold">{languageLabel}</Text>
          </Box>
          <Box
            className="overflow-hidden border-continuous bg-separator"
            style={{ width: StyleSheet.hairlineWidth }}
          />
          <Box className="overflow-hidden border-continuous flex-[1] items-center gap-[4px]">
            <Text className="text-grey text-[12px]">{t('bibleOfflineDetails.books')}</Text>
            <Text className="text-[15px] font-semibold">{bookCount}</Text>
          </Box>
          <Box
            className="overflow-hidden border-continuous bg-separator"
            style={{ width: StyleSheet.hairlineWidth }}
          />
          <Box className="overflow-hidden border-continuous flex-[1] items-center gap-[4px]">
            <Text className="text-grey text-[12px]">{t('bibleOfflineDetails.installedSize')}</Text>
            <Text className="text-[15px] font-semibold">
              {formatSize(bibleArtifact.installedBytes)}
            </Text>
          </Box>
        </Box>

        <VersionReadingStyle version={version} className="mt-[20px]" />

        {activeQueue && (
          <SheetWell className="mt-[20px] p-[14px]">
            <Box className="overflow-hidden border-continuous flex-row items-center">
              <Progress progress={Math.max(progress, 0.04)} size={30} thickness={3} />
              <Box className="overflow-hidden border-continuous ml-[12px] flex-[1]">
                <Text className="font-semibold">{t('bibleOfflineDetails.downloading')}</Text>
                <Text className="text-grey text-[12px] mt-[2px]">
                  {Math.round(progress * 100)} %
                </Text>
              </Box>
              <TouchableBox
                className="overflow-hidden border-continuous px-[8px] py-[6px]"
                onPress={cancelDownload}
              >
                <Text className="text-quart font-semibold">{t('bibleOfflineDetails.cancel')}</Text>
              </TouchableBox>
            </Box>
          </SheetWell>
        )}

        {!activeQueue && failedQueue && (
          <SheetWell className="mt-[20px] p-[14px]">
            <Text className="text-quart font-semibold">
              {t('bibleOfflineDetails.downloadFailed')}
            </Text>
            <TouchableBox
              className="overflow-hidden border-continuous pt-[10px]"
              onPress={() => {
                if (failedQueue.item.id === indexId && bibleInstalled === false) {
                  downloadBibleAndIndex()
                  return
                }
                downloadManager.retry(failedQueue.item.id)
              }}
            >
              <Text className="text-link font-semibold">{t('Réessayer')}</Text>
            </TouchableBox>
          </SheetWell>
        )}

        {!activeQueue && !failedQueue && !availabilityReady && (
          <Box className="overflow-hidden border-continuous flex-row items-center justify-center py-[32px]">
            <FeatherIcon name="clock" size={17} color="grey" />
            <Text className="ml-[9px] text-grey">{t('bibleOfflineDetails.checking')}</Text>
          </Box>
        )}

        {!activeQueue && !failedQueue && availabilityReady && (
          <Box className="overflow-hidden border-continuous mt-[22px] gap-[14px]">
            {indexMark && indexArtifact && !indexInstalled && (
              <SheetWell className="flex-row items-center p-[14px]">
                <IconTile tint="primary">
                  <Text
                    className="text-[17px] font-semibold text-tertiary"
                    style={{ fontFamily: serifFontFamily }}
                  >
                    {indexMark}
                  </Text>
                </IconTile>
                <Box className="overflow-hidden border-continuous ml-[12px] flex-[1] gap-[3px]">
                  <Text className="text-[15px]">
                    {t(
                      strongVersionId
                        ? 'bibleOfflineDetails.includeStrong'
                        : 'bibleOfflineDetails.includeInterlinear'
                    )}
                  </Text>
                  <Text className="text-grey text-[13px]">
                    {t('bibleOfflineDetails.indexOptionSubtitle', {
                      size: formatSize(
                        indexArtifact.installedBytes + (lexiconArtifact?.installedBytes ?? 0)
                      ),
                    })}
                  </Text>
                </Box>
                <Switch
                  accessibilityLabel={t('bibleOfflineDetails.indexOptionTitle')}
                  accessibilityState={{ checked: includeIndex }}
                  value={includeIndex}
                  onValueChange={enabled => setIndexChoice({ versionId, enabled })}
                  trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
                />
              </SheetWell>
            )}

            <Box className="overflow-hidden border-continuous flex-row items-center gap-[10px]">
              <Box className="overflow-hidden border-continuous flex-[1]">
                <Button
                  onPress={
                    bibleInstalled
                      ? downloadBibleAndIndex
                      : includeIndex && (strongVersionId || hasInterlinearIndex)
                        ? downloadBibleAndIndex
                        : downloadBible
                  }
                  disabled={!isConnected || (bibleInstalled === true && !shouldDownloadIndex)}
                  leftIcon={
                    bibleInstalled === false ? (
                      <Box className="overflow-hidden border-continuous mr-[9px]">
                        <FeatherIcon name="download" size={18} color="white" />
                      </Box>
                    ) : undefined
                  }
                >
                  {bibleInstalled
                    ? shouldDownloadIndex
                      ? t('bibleOfflineDetails.download')
                      : t('bibleOfflineDetails.bibleDownloaded')
                    : t('bibleOfflineDetails.downloadSize', {
                        size: formatSize(selectedArchiveBytes),
                      })}
                </Button>
              </Box>
              {bibleInstalled && (
                <TouchableBox
                  className="border-continuous overflow-hidden items-center justify-center rounded-full"
                  accessibilityRole="button"
                  accessibilityLabel={t('bibleOfflineDetails.removeBible')}
                  onPress={removeBible}
                  style={{ width: 48, height: 48, backgroundColor: sheetWellColor }}
                >
                  <FeatherIcon name="trash-2" size={20} color="quart" />
                </TouchableBox>
              )}
            </Box>
          </Box>
        )}

        <VersionRightsDetails version={version} className="mt-[20px]" />
      </SheetScrollView>
    </Sheet>
  )
}

export default BibleOfflineDetailsSheet
