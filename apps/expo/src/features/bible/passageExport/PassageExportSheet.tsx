import { forwardRef, useContext, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSelector } from 'react-redux'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { PanelNavigationContext } from '~common/ContextualPanel/NavigationContext'
import type { PanelScreen } from '~common/ContextualPanel/types'
import FilterChoices from '~common/FilterChoices'
import ChoiceFilterModal from '~common/ChoiceFilterModal'
import MultipleChoiceFilterModal from '~common/MultipleChoiceFilterModal'
import {
  SheetFooter,
  SheetHeader,
  SheetScrollView,
  type SheetFooterProps,
  type SheetRef,
} from '~common/sheet'
import Sheet from '~common/ContextualPanel/ContextualSheet'
import type { VerseIds } from '~common/types'
import Box, { TouchableBox } from '~common/ui/Box'
import SheetWell, { useSheetWellColor } from '~common/ui/SheetWell'
import Button from '~common/ui/Button'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { versions } from '~helpers/bibleVersions'
import { toast } from '~helpers/toast'
import { useResourceAccess } from '~features/resources/resourceAccess'
import { loadBibleVerseTexts } from '~features/resources/resourceQueries'
import type { RootState } from '~redux/modules/reducer'
import type { VersionCode } from '~state/tabs'
import {
  createPassageExport,
  type PassageExportOptions,
  type PassageExportResult,
  type PassageExportScope,
} from './createPassageExport'
import type { PassageExportFormat } from './passageExportFormats'
import { SharingUnavailableError, canExportPdf, savePassageExport } from './savePassageExport'
type PassageExportSource =
  | {
      sourceType: 'selection'
      selectedVerses: VerseIds
      bookNumber?: never
      chapterNumber?: never
    }
  | {
      sourceType: 'chapter'
      bookNumber: number
      chapterNumber: number
      selectedVerses?: never
    }

type PassageExportSheetProps = PassageExportSource & {
  inline?: boolean
  version: VersionCode
}

const ALL_EXPORT_SCOPES = ['selection', 'chapter', 'book', 'bible'] as const
const CHAPTER_EXPORT_SCOPES = ['chapter', 'book', 'bible'] as const
const PREPARE_DEBOUNCE_MS = 150
const PREPARE_TIMEOUT_MS = 15_000
const PREVIEW_MAX_CHARACTERS = 1600

type ExportFilterButtonProps = {
  screen?: PanelScreen
  label: string
  value: string
  onPress: () => void
}

const ExportFilterButton = ({ label, value, onPress, screen }: ExportFilterButtonProps) => {
  const navigation = useContext(PanelNavigationContext)
  const sheetWellColor = useSheetWellColor()
  return (
    <TouchableBox
      className="border-continuous overflow-hidden flex-[1] min-w-[0px] p-[13px] rounded-[12px]"
      style={{ backgroundColor: sheetWellColor }}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      onPress={() => (screen && navigation?.openScreen ? navigation.openScreen(screen) : onPress())}
    >
      <Text className="text-[12px] text-grey" numberOfLines={1}>
        {label}
      </Text>
      <Box className="overflow-hidden border-continuous flex-row items-center mt-[5px] gap-[6px]">
        <Text className="flex-[1] font-semibold text-[15px]" numberOfLines={1}>
          {value}
        </Text>
        <FeatherIcon name="chevron-down" size={16} color="grey" />
      </Box>
    </TouchableBox>
  )
}

const safeFilename = (reference: string) =>
  reference
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()

const PassageExportSheet = forwardRef<SheetRef, PassageExportSheetProps>(
  ({ selectedVerses, bookNumber, chapterNumber, sourceType, version, inline = false }, ref) => {
    const [inlineView, setInlineView] = useState<'scope' | 'content' | 'format' | null>(null)
    const sheetRef = useRef<SheetRef>(null)
    const scopeSheetRef = useRef<SheetRef>(null)
    const contentSheetRef = useRef<SheetRef>(null)
    const formatSheetRef = useRef<SheetRef>(null)
    const generationQueueRef = useRef<Promise<void>>(Promise.resolve())
    const { t } = useTranslation()
    const resources = useResourceAccess()
    const insets = useSafeAreaInsets()
    const notes = useSelector((state: RootState) => state.user.bible.notes)
    const links = useSelector((state: RootState) => state.user.bible.links)
    const relations = useSelector((state: RootState) => state.user.bible.relations)
    const wordAnnotations = useSelector((state: RootState) => state.user.bible.wordAnnotations)
    const studies = useSelector((state: RootState) => state.user.bible.studies)
    const highlights = useSelector((state: RootState) => state.user.bible.highlights)
    const strongsGrec = useSelector((state: RootState) => state.user.bible.strongsGrec)
    const strongsHebreu = useSelector((state: RootState) => state.user.bible.strongsHebreu)
    const naves = useSelector((state: RootState) => state.user.bible.naves)
    const words = useSelector((state: RootState) => state.user.bible.words)
    const sync = useSelector((state: RootState) => state.user.sync)
    const userId = useSelector((state: RootState) => state.user.id)
    const initialScope: PassageExportScope = sourceType === 'chapter' ? 'chapter' : 'selection'
    const availableScopes = sourceType === 'chapter' ? CHAPTER_EXPORT_SCOPES : ALL_EXPORT_SCOPES
    const [scope, setScope] = useState<PassageExportScope>(initialScope)
    const [options, setOptions] = useState<PassageExportOptions>({
      bibleText: true,
      notes: true,
      links: true,
      relations: true,
      tags: true,
    })
    const [format, setFormat] = useState<PassageExportFormat>('text')
    const [result, setResult] = useState<PassageExportResult | null>(null)
    const [isPresented, setIsPresented] = useState(inline)
    const [isPreparing, setIsPreparing] = useState(false)
    const [isExporting, setIsExporting] = useState(false)
    const versionName = versions[version]?.name || version
    const hasIncompleteSync =
      Boolean(userId) && (sync.isLoading || !Object.values(sync.loaded).every(Boolean))
    const scopeLabels: Record<PassageExportScope, string> = {
      selection: t('passageExport.scope.selection'),
      chapter: t('passageExport.scope.chapter'),
      book: t('passageExport.scope.book'),
      bible: t('passageExport.scope.bible'),
    }
    const scopeOptions = availableScopes.map(value => ({ value, label: scopeLabels[value] }))
    const formatLabels: Record<PassageExportFormat, string> = {
      text: t('passageExport.format.text'),
      csv: t('passageExport.format.csv'),
      pdf: t('passageExport.format.pdf'),
    }
    const formatOptions = (['text', 'csv', 'pdf'] as const)
      .filter(value => value !== 'pdf' || canExportPdf())
      .map(value => ({ value, label: formatLabels[value] }))
    const contentOptions: { key: keyof PassageExportOptions; label: string }[] = [
      { key: 'bibleText', label: t('passageExport.content.bibleText') },
      { key: 'notes', label: t('Notes') },
      { key: 'links', label: t('Liens') },
      { key: 'relations', label: t('Relations') },
      { key: 'tags', label: t('passageExport.content.tags') },
    ]
    const selectedContentLabels = contentOptions
      .filter(option => options[option.key])
      .map(option => option.label)
    const selectedContentValues = contentOptions
      .filter(option => options[option.key])
      .map(option => option.key)
    const contentSummary =
      selectedContentLabels.length === contentOptions.length
        ? t('Tout')
        : selectedContentLabels.length
          ? `${selectedContentLabels.slice(0, 2).join(', ')}${selectedContentLabels.length > 2 ? ` +${selectedContentLabels.length - 2}` : ''}`
          : t('passageExport.content.none')

    useImperativeHandle(ref, () => ({
      present: () => sheetRef.current?.present(),
      presentAt: snapPoint => sheetRef.current?.presentAt(snapPoint),
      resizeTo: snapPoint => sheetRef.current?.resizeTo(snapPoint),
      dismiss: () => sheetRef.current?.dismiss(),
      dismissThen: action => sheetRef.current?.dismissThen(action),
      close: () => sheetRef.current?.close(),
      forceClose: () => sheetRef.current?.forceClose(),
    }))

    useEffect(() => {
      if (!isPresented) {
        setResult(null)
        setIsPreparing(false)
        return
      }

      const exportVerseKeys = Object.keys(selectedVerses || {})
      if (sourceType === 'selection' && !exportVerseKeys.length) {
        setResult(null)
        setIsPreparing(false)
        return
      }

      let cancelled = false
      let timeoutId: ReturnType<typeof setTimeout> | undefined
      setIsPreparing(true)
      setResult(null)

      const debounceId = setTimeout(() => {
        const generation = generationQueueRef.current.then(async () => {
          if (cancelled) throw new Error('Passage export preparation cancelled')
          let timedOut = false
          const preparation = createPassageExport({
            scope,
            selectedVerseKeys: exportVerseKeys,
            scopeContext:
              sourceType === 'chapter' ? { book: bookNumber, chapter: chapterNumber } : undefined,
            version: { code: version, name: versionName },
            options,
            data: {
              notes,
              links,
              relations,
              wordAnnotations,
              studies,
              highlights,
              strongsGrec,
              strongsHebreu,
              naves,
              words,
            },
            loadVerseTexts: verseKeys =>
              loadBibleVerseTexts(resources, version, verseKeys, () => cancelled || timedOut),
          })
          const timeout = new Promise<never>((_, reject) => {
            timeoutId = setTimeout(() => {
              timedOut = true
              reject(new Error('Passage export preparation timed out'))
            }, PREPARE_TIMEOUT_MS)
          })

          try {
            return await Promise.race([preparation, timeout])
          } finally {
            if (timeoutId) clearTimeout(timeoutId)
          }
        })
        generationQueueRef.current = generation.then(
          () => undefined,
          () => undefined
        )

        generation
          .then(nextResult => {
            if (!cancelled) setResult(nextResult)
          })
          .catch(error => {
            if (!cancelled) {
              setResult(null)
              toast.error(
                error instanceof Error && error.message.includes('timed out')
                  ? t('passageExport.prepareTimeout')
                  : t('passageExport.prepareError')
              )
            }
          })
          .finally(() => {
            if (!cancelled) setIsPreparing(false)
          })
      }, PREPARE_DEBOUNCE_MS)

      return () => {
        cancelled = true
        clearTimeout(debounceId)
        if (timeoutId) clearTimeout(timeoutId)
      }
    }, [
      isPresented,
      scope,
      options,
      sourceType,
      selectedVerses,
      bookNumber,
      chapterNumber,
      version,
      versionName,
      notes,
      links,
      relations,
      wordAnnotations,
      studies,
      highlights,
      strongsGrec,
      strongsHebreu,
      naves,
      words,
      resources,
      t,
    ])

    const toggleOption = (key: keyof PassageExportOptions) => {
      setResult(null)
      if (isPresented) setIsPreparing(true)
      setOptions(current => ({ ...current, [key]: !current[key] }))
    }

    const hasContent = Boolean(
      result &&
      (result.verseKeys.length ||
        result.counts.notes ||
        result.counts.links ||
        result.counts.relations ||
        result.counts.tags)
    )

    const exportFile = async () => {
      if (!result || !hasContent) return
      setIsExporting(true)
      try {
        await savePassageExport(
          result,
          format,
          safeFilename(result.reference) || 'bible-strong-export',
          t('passageExport.title')
        )
      } catch (error) {
        toast.error(
          error instanceof SharingUnavailableError
            ? t('passageExport.sharingUnavailable')
            : t('passageExport.exportError')
        )
      } finally {
        setIsExporting(false)
      }
    }

    const footer = (props: SheetFooterProps) => (
      <SheetFooter {...props}>
        <Button
          onPress={exportFile}
          disabled={!hasContent || isPreparing}
          isLoading={isExporting}
          style={{ width: '100%' }}
        >
          {t('app.export')}
        </Button>
      </SheetFooter>
    )

    const previewCharacters = Array.from(result?.text || '')
    const preview =
      previewCharacters.length > PREVIEW_MAX_CHARACTERS
        ? `${previewCharacters.slice(0, PREVIEW_MAX_CHARACTERS).join('').trim()}\n…`
        : previewCharacters.join('')

    if (inline && inlineView)
      return (
        <Box>
          <TouchableBox className="p-3 flex-row items-center" onPress={() => setInlineView(null)}>
            <Text>{t('Retour')}</Text>
          </TouchableBox>
          {inlineView === 'format'
            ? formatOptions.map(option => (
                <TouchableBox
                  key={option.value}
                  className="p-3 flex-row items-center"
                  onPress={() => {
                    setFormat(option.value)
                    setInlineView(null)
                  }}
                >
                  <Text>
                    {format === option.value ? '✓ ' : ''}
                    {option.label}
                  </Text>
                </TouchableBox>
              ))
            : inlineView === 'scope'
              ? scopeOptions.map(option => (
                  <TouchableBox
                    key={option.value}
                    className="p-3 flex-row items-center"
                    onPress={() => {
                      setResult(null)
                      setIsPreparing(true)
                      setScope(option.value)
                      setInlineView(null)
                    }}
                  >
                    <Text>
                      {scope === option.value ? '✓ ' : ''}
                      {option.label}
                    </Text>
                  </TouchableBox>
                ))
              : contentOptions.map(option => (
                  <TouchableBox
                    key={option.key}
                    className="p-3 flex-row items-center"
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: options[option.key] }}
                    onPress={() => toggleOption(option.key)}
                  >
                    <Text>
                      {options[option.key] ? '☑ ' : '☐ '}
                      {option.label}
                    </Text>
                  </TouchableBox>
                ))}
        </Box>
      )
    const Container = inline ? InlineExportContainer : Sheet
    return (
      <>
        <Container
          ref={sheetRef}
          snapPoints={[1]}
          header={<SheetHeader title={t('passageExport.title')} />}
          footer={footer}
          onPresent={() => {
            setScope(initialScope)
            if (!formatOptions.some(option => option.value === format)) setFormat('text')
            setIsPresented(true)
          }}
          onDismiss={() => {
            setIsPresented(false)
            setIsPreparing(false)
            setResult(null)
          }}
        >
          <SheetScrollView
            contentContainerStyle={{ padding: 20, paddingBottom: 20 + insets.bottom, gap: 20 }}
          >
            <Box className="overflow-hidden border-continuous">
              <Box className="overflow-hidden border-continuous flex-row gap-[10px]">
                <ExportFilterButton
                  label={t('passageExport.scope')}
                  screen={{
                    title: t('passageExport.scope'),
                    content: navigation => (
                      <FilterChoices
                        options={scopeOptions.map(option => ({
                          key: option.value,
                          label: option.label,
                          selected: scope === option.value,
                          onSelect: () => {
                            setResult(null)
                            setIsPreparing(true)
                            setScope(option.value)
                            navigation.back()
                          },
                        }))}
                      />
                    ),
                  }}
                  value={scopeLabels[scope]}
                  onPress={() =>
                    inline ? setInlineView('scope') : scopeSheetRef.current?.present()
                  }
                />
                <ExportFilterButton
                  label={t('passageExport.content')}
                  screen={{
                    title: t('passageExport.content'),
                    content: () => (
                      <ExportContentChoices
                        choices={contentOptions}
                        initial={options}
                        onToggle={toggleOption}
                      />
                    ),
                  }}
                  value={contentSummary}
                  onPress={() =>
                    inline ? setInlineView('content') : contentSheetRef.current?.present()
                  }
                />
              </Box>
              <Box className="overflow-hidden border-continuous flex-row gap-[10px] mt-[10px]">
                <ExportFilterButton
                  label={t('passageExport.format')}
                  screen={{
                    title: t('passageExport.format'),
                    content: navigation => (
                      <FilterChoices
                        options={formatOptions.map(option => ({
                          key: option.value,
                          label: option.label,
                          selected: format === option.value,
                          onSelect: () => {
                            setFormat(option.value)
                            navigation.back()
                          },
                        }))}
                      />
                    ),
                  }}
                  value={formatLabels[format]}
                  onPress={() =>
                    inline ? setInlineView('format') : formatSheetRef.current?.present()
                  }
                />
              </Box>
            </Box>

            <Box className="overflow-hidden border-continuous gap-[8px]">
              <Text className="text-[13px] text-grey">{t('passageExport.preview')}</Text>
              {result && (
                <Text className="text-grey text-[12px]">
                  {t('passageExport.summary', result.counts)}
                </Text>
              )}
              {hasIncompleteSync && (
                <SheetWell className="p-[12px]">
                  <Text
                    className="text-grey text-[12px]"
                    style={{ flexDirection: 'column-reverse' }}
                  >
                    {t('passageExport.syncWarning')}
                  </Text>
                </SheetWell>
              )}
              {result?.missingVerseTextKeys.length ? (
                <SheetWell className="p-[12px]">
                  <Text
                    className="text-grey text-[12px]"
                    style={{ flexDirection: 'column-reverse' }}
                  >
                    {t('passageExport.missingBibleText', {
                      count: result.missingVerseTextKeys.length,
                    })}
                  </Text>
                </SheetWell>
              ) : null}
              {result?.hasSkippedInvalidData ? (
                <SheetWell className="p-[12px]">
                  <Text
                    className="text-grey text-[12px]"
                    style={{ flexDirection: 'column-reverse' }}
                  >
                    {t('passageExport.invalidDataSkipped')}
                  </Text>
                </SheetWell>
              ) : null}
              <SheetWell className="p-[16px]">
                <Text
                  className="text-[13px] leading-[20px]"
                  selectable
                  style={{ flexDirection: 'column-reverse' }}
                >
                  {isPreparing
                    ? t('passageExport.preparing')
                    : hasContent
                      ? preview
                      : t('passageExport.empty')}
                </Text>
              </SheetWell>
            </Box>
          </SheetScrollView>
        </Container>

        <ChoiceFilterModal
          ref={scopeSheetRef}
          title={t('passageExport.scope')}
          selectedValue={scope}
          options={scopeOptions}
          onSelect={nextScope => {
            setResult(null)
            if (isPresented) setIsPreparing(true)
            setScope(nextScope)
            scopeSheetRef.current?.dismiss()
          }}
        />

        <ChoiceFilterModal
          ref={formatSheetRef}
          title={t('passageExport.format')}
          selectedValue={format}
          options={formatOptions}
          onSelect={nextFormat => {
            setFormat(nextFormat)
            formatSheetRef.current?.dismiss()
          }}
        />

        <MultipleChoiceFilterModal
          ref={contentSheetRef}
          title={t('passageExport.content')}
          selectedValues={selectedContentValues}
          options={contentOptions.map(option => ({
            value: option.key,
            label: option.label,
          }))}
          onToggle={toggleOption}
        />
      </>
    )
  }
)

PassageExportSheet.displayName = 'PassageExportSheet'

const InlineExportContainer = ({
  children,
  footer: Footer,
}: import('~common/sheet').SheetProps & { ref?: React.Ref<SheetRef> }) => (
  <Box>
    {children}
    {Footer && <Footer />}
  </Box>
)

export default PassageExportSheet

function ExportContentChoices({
  choices,
  initial,
  onToggle,
}: {
  choices: { key: keyof PassageExportOptions; label: string }[]
  initial: PassageExportOptions
  onToggle: (key: keyof PassageExportOptions) => void
}) {
  const [selected, setSelected] = useState(initial)
  return (
    <FilterChoices
      showCheckbox
      options={choices.map(choice => ({
        key: choice.key,
        label: choice.label,
        selected: selected[choice.key],
        onSelect: () => {
          setSelected(current => ({ ...current, [choice.key]: !current[choice.key] }))
          onToggle(choice.key)
        },
      }))}
    />
  )
}
