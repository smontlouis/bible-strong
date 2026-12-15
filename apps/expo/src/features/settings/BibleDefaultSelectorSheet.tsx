import React from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { type SheetRef } from '~common/sheet'
import Sheet from '~common/ContextualPanel/ContextualSheet'
import FiltersHeader from '~common/FiltersHeader'
import PanelSearch from '~common/ContextualPanel/PanelSearch'
import VersionSelectorItem from '~features/bible/VersionSelectorItem'
import {
  useVersionCatalog,
  VersionCatalogHeader,
  VersionCatalogList,
} from '~features/bible/VersionCatalogView'
import {
  getBibleDefaultCatalog,
  type BibleDefaultSelectionKind,
} from '~features/bible/bibleDefaultCatalog'
import { isStrongCapableBibleVersion } from '~helpers/strongBiblePublications'
import type { VersionCode } from '~state/tabs'
import { createOfflineCopyId } from '~helpers/offlineCopyId'
import { useOfflineResourceState } from '~features/resources/useOfflineResourceRegistry'
import BibleOfflineDetailsSheet from '~features/bible/VersionSelectorSheet/BibleOfflineDetailsSheet'
import type { Version } from '~helpers/bibleVersions'
import { useTheme } from '~themes/ThemeProvider'

type Props = {
  kind: BibleDefaultSelectionKind
  selectedVersionId: string
  sheetRef: React.RefObject<SheetRef | null>
  title: string
  onSelect: (versionId: VersionCode) => void
  /** The Bible reader's rows: its colours, its capabilities and the « … » offline menu. */
  readerRows?: boolean
}

const BibleDefaultSelectorSheet = ({
  kind,
  selectedVersionId,
  sheetRef,
  title,
  onSelect,
  readerRows = false,
}: Props) => {
  const insets = useSafeAreaInsets()
  const theme = useTheme()
  const offlineDetailsRef = React.useRef<SheetRef>(null)
  const [offlineDetailsVersion, setOfflineDetailsVersion] = React.useState<
    (Version & { displayName?: string }) | undefined
  >()
  // Defined once: a new function per row would render every row again
  const openOfflineDetails = (version: Version & { displayName?: string }) => {
    setOfflineDetailsVersion(version)
    requestAnimationFrame(() => offlineDetailsRef.current?.present())
  }
  const versionCatalog = useVersionCatalog(getBibleDefaultCatalog(kind))
  const [revealKey, setRevealKey] = React.useState(0)
  const [pendingStrongVersionId, setPendingStrongVersionId] = React.useState<VersionCode>()
  const pendingStrongResource = useOfflineResourceState(
    pendingStrongVersionId && isStrongCapableBibleVersion(pendingStrongVersionId)
      ? createOfflineCopyId({ kind: 'strong-bible-index', versionId: pendingStrongVersionId })
      : undefined
  )

  const selectVersion = (versionId: VersionCode) => {
    if (kind === 'strong' && !isStrongCapableBibleVersion(versionId)) return

    onSelect(versionId)
    sheetRef.current?.dismiss()
  }

  React.useEffect(() => {
    if (kind !== 'strong' || !pendingStrongVersionId) return
    if (pendingStrongResource?.availability.status !== 'available') return

    setPendingStrongVersionId(undefined)
    onSelect(pendingStrongVersionId)
    sheetRef.current?.dismiss()
  }, [kind, onSelect, pendingStrongResource?.availability.status, pendingStrongVersionId, sheetRef])

  const headerProps =
    kind === 'strong'
      ? {
          ...versionCatalog.headerProps,
          filters: versionCatalog.headerProps.filters.filter(
            filter => filter.key !== 'availability'
          ),
        }
      : versionCatalog.headerProps

  return (
    <>
      <Sheet
        ref={sheetRef}
        panelWidth={500}
        panelFlush
        panelCentered={readerRows}
        panelHeaderRight={
          <FiltersHeader
            buttonOnly
            title={title}
            {...headerProps}
            filters={headerProps.filters.filter(filter => filter.key !== 'search')}
          />
        }
        panelHeaderContent={
          <PanelSearch value={versionCatalog.query} onChange={versionCatalog.setQuery} />
        }
        snapPoints={[1]}
        backgroundColor={readerRows ? theme.colors.reverse : undefined}
        onPresentStart={() => {
          versionCatalog.resetSearch()
          setRevealKey(current => current + 1)
        }}
        header={<VersionCatalogHeader title={title} {...headerProps} />}
      >
        <VersionCatalogList
          sections={versionCatalog.sections}
          grouping={versionCatalog.grouping}
          query={versionCatalog.query}
          openStyleInfo={versionCatalog.openStyleInfo}
          bottomInset={insets.bottom}
          revealVersionId={selectedVersionId}
          revealKey={revealKey}
          scrollToTopKey={versionCatalog.filterKey}
          renderItem={({ item }) => (
            <VersionSelectorItem
              version={item}
              isSelected={item.id === selectedVersionId}
              selectionRequirement={kind === 'strong' ? 'strong' : 'bible'}
              showStrongIndex={readerRows || undefined}
              onOpenOfflineDetails={readerRows ? openOfflineDetails : undefined}
              onChange={selectVersion}
              onDownloadStart={
                kind === 'strong' ? versionId => setPendingStrongVersionId(versionId) : undefined
              }
              onDownloadComplete={kind === 'reading' ? selectVersion : undefined}
            />
          )}
        />
      </Sheet>
      {versionCatalog.modals}
      {readerRows && (
        <BibleOfflineDetailsSheet sheetRef={offlineDetailsRef} version={offlineDetailsVersion} />
      )}
    </>
  )
}

export default BibleDefaultSelectorSheet
