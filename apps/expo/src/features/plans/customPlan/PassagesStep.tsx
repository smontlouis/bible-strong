import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ScrollView, type TextInput as NativeTextInput, type View } from 'react-native'
import KeyboardPaddingView from '~common/KeyboardPaddingView'
import Link from '~common/Link'
import Sheet from '~common/ModalSheet'
import { SheetHeader, SheetView, type SheetRef } from '~common/sheet'
import Box from '~common/ui/Box'
import { twMerge } from '~common/ui/classNames'
import { FeatherIcon } from '~common/ui/Icon'
import { TextInput } from '~common/ui/InterfaceTextInput'
import { ListRow, ListSeparator } from '~common/ui/ListSection'
import SheetWell from '~common/ui/SheetWell'
import Text from '~common/ui/Text'
import { toast } from '~helpers/toast'
import { useTheme } from '~themes/ThemeProvider'
import { getLanguage } from '../../../../i18n'
import {
  addPassages,
  EMPTY_COMPOSITION,
  moveLine,
  removeLine,
  reorderLine,
  replaceLine,
  splitLine,
  type Composition,
  type PlanLine,
} from './composition'
import { OptionRow, Rise, StepHeading } from './CreatePlanControls'
import { compositionSummary } from './CreatePlanSteps'
import { formatMinutes } from './CreatePlanSummary'
import { getGeneratorData, minutesOf } from './customPlan'
import { choosableBooks, type CustomPlanDraft } from './customPlanDraft'
import { parseTypedPassages } from './passageInput'
import { passageLabel } from './passageLabel'
import { PassagePicker, type PickerTarget } from './PassagePicker'
import { PassageRow, PassageRows, useDragPage } from './PassageRows'
import { rangeWords, type PassageRange } from './passages'
import { readyMadeComposition } from './readyMadeComposition'

/** The typed passages shown before they are added; past this, a count. */
const MAX_PREVIEWS = 12
const UNDO_MS = 5000

/** A row taken from its place, waiting for the reader to say where it goes. */
const PlaceHere = ({ onPress }: { onPress: () => void }) => {
  const { t } = useTranslation()
  return (
    <Link
      onPress={onPress}
      accessibilityRole="button"
      className="h-[44px] rounded-[12px] border-continuous border-[1.5px] border-dashed border-primary bg-light-primary items-center justify-center"
    >
      <Text className="text-link font-semibold text-[14px]">
        {t('customPlan.compose.placeHere')}
      </Text>
    </Link>
  )
}

const GroupHeader = ({
  title,
  time,
  open,
  onPress,
}: {
  title: string
  time: string
  open: boolean
  onPress: () => void
}) => (
  <Link
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={`${title}, ${time}`}
    accessibilityState={{ expanded: open }}
    className="flex-row items-center gap-[10px] h-[52px] px-[14px] rounded-[12px] border-continuous bg-surface"
  >
    <Text className="flex-1 text-default font-bold text-[16px]" numberOfLines={1}>
      {title}
    </Text>
    <Text className="text-grey text-[13px]">{time}</Text>
    <FeatherIcon name={open ? 'chevron-up' : 'chevron-down'} size={18} color="grey" />
  </Link>
)

/**
 * « Composer passage par passage »: one ordered list. A passage is typed (« ps 2-4, jean 3 ») or
 * picked in the Bible, and lands at the end; a row is dragged by its handle, or opened for the
 * rest. It takes the whole step, with its own scroll, so that the field stays under the list.
 */
export const PassagesStep = ({
  draft,
  update,
  canon,
  eyebrow,
  maxWidth,
}: {
  draft: CustomPlanDraft
  update: (change: Partial<CustomPlanDraft>) => void
  canon: readonly number[]
  eyebrow: ReactNode
  maxWidth: number
}) => {
  const { t, i18n } = useTranslation()
  const theme = useTheme()
  const lang = i18n.language.startsWith('fr') ? 'fr' : 'en'
  const { words } = getGeneratorData()
  const { composition } = draft
  const { lines, groups } = composition
  const books = choosableBooks(canon)
  const page = useDragPage()
  const field = useRef<NativeTextInput>(null)
  const picker = useRef<SheetRef>(null)
  const rowSheet = useRef<SheetRef>(null)
  const undoToast = useRef<string | number>(undefined)
  // The list grew at its end: the page follows it once laid out.
  const followEnd = useRef(false)
  const [typed, setTyped] = useState('')
  const [open, setOpen] = useState<number[]>([])
  const [selected, setSelected] = useState<PlanLine>()
  const [movingId, setMovingId] = useState<number>()
  const [target, setTarget] = useState<PickerTarget & { id?: number }>({})
  const [revealId, setRevealId] = useState<number>()
  const taken = useRef<View>(null)
  const moving = lines.find(line => line.id === movingId)

  // The places open between the rows push the taken row away: the page goes back to it.
  useEffect(() => {
    if (movingId === undefined) return
    taken.current?.measureInWindow((_x, y, _width, height) => page.reveal(y, height))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [movingId])
  const endMove = () => {
    setRevealId(movingId)
    setMovingId(undefined)
  }

  const labelOf = (range: PassageRange) => passageLabel(range, words, t)
  const timeOf = (ranges: readonly PassageRange[]) =>
    formatMinutes(
      minutesOf(
        ranges.reduce((sum, range) => sum + rangeWords(words, range), 0),
        draft.speed,
        lang
      )
    )
  const textOf = (line: PlanLine) => ({ name: labelOf(line), time: timeOf([line]) })

  const change = (next: Composition, done?: string) => {
    if (undoToast.current !== undefined) toast.dismiss(undoToast.current)
    undoToast.current = undefined
    update({ composition: next })
    if (!done) return
    undoToast.current = toast(done, {
      duration: UNDO_MS,
      action: { label: t('Annuler'), onClick: () => change(composition) },
    })
  }
  // Going on to the next step keeps the list as it is.
  useEffect(
    () => () => {
      if (undoToast.current !== undefined) toast.dismiss(undoToast.current)
    },
    []
  )

  const add = (ranges: readonly PassageRange[]) => {
    change(addPassages(composition, ranges))
    if (groups.length) setOpen(current => [...new Set([...current, groups.length - 1])])
    followEnd.current = true
  }

  const entries = parseTypedPassages(typed, { words, books, language: getLanguage() })
  const found = entries.flatMap(({ range }) => (range ? [range] : []))
  const submit = () => {
    if (!found.length) return
    add(found)
    // What was not understood stays, to be corrected.
    setTyped(
      entries
        .filter(({ range }) => !range)
        .map(({ text }) => text)
        .join(', ')
    )
  }

  const openPicker = (next: PickerTarget & { id?: number }) => {
    setTarget(next)
    field.current?.blur()
    picker.current?.present()
  }
  const startFrom = (order: 'canonical' | 'chronological') => {
    change(readyMadeComposition(words, order, books))
    setOpen([])
  }
  const place = (at: { before?: number; group?: number }) => {
    if (!moving) return
    change(
      moveLine(composition, moving.id, at),
      t('customPlan.compose.moved', { passage: labelOf(moving) })
    )
    endMove()
  }

  /** The rows of a group with the places a taken row can go, all but the two around it. */
  const placesOf = (rows: readonly PlanLine[], group?: number) => {
    const from = rows.findIndex(row => row.id === movingId)
    return (
      <Box className="gap-[8px]">
        {rows.map((row, index) => (
          <Box key={row.id} ref={row.id === movingId ? taken : undefined} className="gap-[8px]">
            {index !== from && (from < 0 || index !== from + 1) && (
              <PlaceHere onPress={() => place({ before: row.id, group })} />
            )}
            <PassageRow line={row} text={textOf(row)} highlighted={row.id === movingId} />
          </Box>
        ))}
        {(from < 0 || from !== rows.length - 1) && <PlaceHere onPress={() => place({ group })} />}
      </Box>
    )
  }
  const rowsOf = (rows: readonly PlanLine[], group?: number) =>
    moving ? (
      placesOf(rows, group)
    ) : (
      <PassageRows
        lines={rows}
        textOf={textOf}
        page={page}
        revealId={revealId}
        onPress={line => {
          field.current?.blur()
          setSelected(line)
          rowSheet.current?.present()
        }}
        onReorder={(id, to) => change(reorderLine(composition, id, to))}
      />
    )

  const chapters = selected ? selected.endChapter - selected.startChapter + 1 : 0
  const choose = (action: (line: PlanLine) => void) => () =>
    rowSheet.current?.dismissThen(() => {
      if (selected) action(selected)
    })

  const empty = !lines.length && !groups.length
  return (
    <KeyboardPaddingView style={{ flex: 1 }}>
      <ScrollView
        ref={page.scrollRef}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        onContentSizeChange={(_width, height) => {
          page.contentHeight.set(height)
          if (!followEnd.current) return
          followEnd.current = false
          page.scrollRef.current?.scrollToEnd({ animated: true })
        }}
        contentContainerStyle={{
          width: '100%',
          maxWidth,
          alignSelf: 'center',
          paddingHorizontal: 20,
          paddingTop: 24,
          paddingBottom: 28,
        }}
      >
        <Rise step>
          <StepHeading eyebrow={eyebrow} title={t('customPlan.questions.passages')} />
          {empty ? (
            <Box className="gap-[10px]">
              <OptionRow
                icon="grid"
                title={t('customPlan.compose.pick')}
                detail={t('customPlan.compose.pickHint')}
                onPress={() => openPicker({})}
              />
              <Text className="text-grey text-[14px] text-center pt-[18px] pb-[4px]">
                {t('customPlan.compose.startFrom')}
              </Text>
              {(['chronological', 'canonical'] as const).map(order => (
                <OptionRow
                  key={order}
                  icon={order === 'chronological' ? 'clock' : 'list'}
                  title={t(`customPlan.compose.${order}`)}
                  detail={t(`customPlan.compose.${order}Hint`)}
                  onPress={() => startFrom(order)}
                />
              ))}
            </Box>
          ) : (
            <Box className="gap-[8px]">
              <Text className="text-grey text-[14px] text-center pb-[8px]">
                {compositionSummary(draft, lang, t)}
              </Text>
              {groups.length
                ? groups.map((name, group) => {
                    const rows = lines.filter(line => line.group === group)
                    const isOpen = open.includes(group)
                    return (
                      <Box key={name} className="gap-[8px]">
                        <GroupHeader
                          title={t(name)}
                          time={rows.length ? timeOf(rows) : ''}
                          open={isOpen}
                          onPress={() =>
                            setOpen(isOpen ? open.filter(item => item !== group) : [...open, group])
                          }
                        />
                        {isOpen && rowsOf(rows, group)}
                      </Box>
                    )
                  })
                : rowsOf(lines)}
              {!moving && (
                <Link
                  onPress={() => change(EMPTY_COMPOSITION, t('customPlan.compose.cleared'))}
                  accessibilityRole="button"
                  className="self-center h-[44px] px-[16px] justify-center"
                >
                  <Text className="text-grey font-semibold text-[14px]">
                    {t('customPlan.compose.clear')}
                  </Text>
                </Link>
              )}
            </Box>
          )}
        </Rise>
      </ScrollView>
      <Box className="border-t border-separator bg-canvas">
        <Box className="w-full self-center px-[20px] py-[10px] gap-[10px]" style={{ maxWidth }}>
          {moving ? (
            <Link
              onPress={endMove}
              accessibilityRole="button"
              className="h-[48px] rounded-full bg-light-primary items-center justify-center"
            >
              <Text className="text-link font-bold text-[16px]">
                {t('customPlan.compose.cancelMove')}
              </Text>
            </Link>
          ) : (
            <>
              {entries.length > 0 && (
                <Box accessibilityLiveRegion="polite" className="flex-row flex-wrap gap-[6px]">
                  {entries.slice(0, MAX_PREVIEWS).map(({ text, range }, index) => (
                    <Text
                      key={index}
                      accessibilityLabel={
                        range ? undefined : t('customPlan.compose.notFound', { text })
                      }
                      className={twMerge(
                        'rounded-full overflow-hidden px-[12px] py-[5px] text-[14px] border border-transparent',
                        range
                          ? 'bg-light-primary text-link font-semibold'
                          : 'border-dashed border-quart text-quart'
                      )}
                    >
                      {range ? labelOf(range) : `${text} ?`}
                    </Text>
                  ))}
                  {entries.length > MAX_PREVIEWS && (
                    <Text className="text-grey text-[14px] py-[5px]">
                      +{entries.length - MAX_PREVIEWS}
                    </Text>
                  )}
                </Box>
              )}
              <Box className="flex-row items-center gap-[8px]">
                <TextInput
                  ref={field}
                  value={typed}
                  onChangeText={setTyped}
                  onSubmitEditing={submit}
                  submitBehavior="submit"
                  autoCorrect={false}
                  autoCapitalize="none"
                  spellCheck={false}
                  returnKeyType="done"
                  placeholder={t('customPlan.compose.placeholder')}
                  placeholderTextColor={theme.colors.grey}
                  accessibilityLabel={t('customPlan.compose.field')}
                  className="flex-1 h-[48px] rounded-full bg-surface border border-border px-[18px] text-default text-[16px]"
                />
                <Link
                  onPress={typed.trim() ? submit : () => openPicker({})}
                  disabled={!!typed.trim() && !found.length}
                  accessibilityRole="button"
                  accessibilityLabel={
                    typed.trim() ? t('customPlan.compose.add') : t('customPlan.compose.pick')
                  }
                  accessibilityState={{ disabled: !!typed.trim() && !found.length }}
                  className={twMerge(
                    'w-[48px] h-[48px] rounded-full items-center justify-center bg-light-primary',
                    !!typed.trim() && 'bg-primary',
                    !!typed.trim() && !found.length && 'opacity-40'
                  )}
                >
                  <FeatherIcon
                    name={typed.trim() ? 'plus' : 'grid'}
                    size={20}
                    color={typed.trim() ? 'white' : 'link'}
                  />
                </Link>
              </Box>
            </>
          )}
        </Box>
      </Box>
      <PassagePicker
        sheetRef={picker}
        target={target}
        words={words}
        books={books}
        timeOf={range => timeOf([range])}
        onPick={range =>
          target.id === undefined
            ? add([range])
            : change(replaceLine(composition, target.id, range))
        }
      />
      <Sheet ref={rowSheet} header={<SheetHeader title={selected ? labelOf(selected) : ''} />}>
        <SheetView className="p-[20px]">
          <SheetWell>
            <ListRow
              label={t('customPlan.compose.change')}
              icon={<FeatherIcon name="edit-3" size={15} color="primary" />}
              iconTint="primary"
              hasChevron={false}
              onPress={choose(line => openPicker({ replace: line, id: line.id }))}
            />
            <ListSeparator />
            <ListRow
              label={t('customPlan.compose.move')}
              icon={<FeatherIcon name="move" size={15} color="primary" />}
              iconTint="primary"
              hasChevron={false}
              disabled={lines.length < 2}
              onPress={choose(line => setMovingId(line.id))}
            />
            <ListSeparator />
            {chapters > 1 && (
              <>
                <ListRow
                  label={t('customPlan.compose.split', { count: chapters })}
                  icon={<FeatherIcon name="scissors" size={15} color="primary" />}
                  iconTint="primary"
                  hasChevron={false}
                  onPress={choose(line =>
                    change(
                      splitLine(words, composition, line.id),
                      t('customPlan.compose.splitDone', { passage: labelOf(line) })
                    )
                  )}
                />
                <ListSeparator />
              </>
            )}
            <ListRow
              label={t('customPlan.compose.remove')}
              icon={<FeatherIcon name="trash-2" size={15} color="quart" />}
              iconTint="quart"
              destructive
              hasChevron={false}
              onPress={choose(line =>
                change(
                  removeLine(composition, line.id),
                  t('customPlan.compose.removed', { passage: labelOf(line) })
                )
              )}
            />
          </SheetWell>
        </SheetView>
      </Sheet>
    </KeyboardPaddingView>
  )
}
