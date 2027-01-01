import { useSetAtom } from 'jotai/react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useEntityTagsScreen } from '~common/ContextualPanel/useEntityTagsScreen'
import { personalContentIcons } from '~common/personalContent'
import Box from '~common/ui/Box'
import Text from '~common/ui/Text'
import { isEditingTarget } from '~features/keyboard-shortcuts/keyboardTargets'
import {
  digitOf,
  findShortcut,
  formatShortcut,
  matchShortcut,
} from '~features/keyboard-shortcuts/keymap'
import { INSERT_ACTION } from '~features/studies/drag/insertAction'
import type { StudyVerseData } from '~features/studies/hooks/verseOperations'
import { useColorItems } from '~helpers/useHighlightColors'
import { colorPickerModalAtom } from '~state/app'
import { useTheme } from '~themes/ThemeProvider'
import { resolveUniverseColors } from '~themes/universeColors'
import {
  useAnnotationTools,
  useAnnotationTypeLabels,
  type AnnotationToolbarProps,
} from './AnnotationControls'
import { useStrongWordsMessage, withCount } from './AnnotationGroups'
import { getWordRangesExcerpt } from './annotationWords'
import type { AnnotationType } from './hooks/useAnnotationMode'
import ActionItem from './SelectedVersesModal/components/ActionItem'
import type { SelectionMenuContent } from './SelectedVersesModal/useVerseSelectionMenu'
import MoreActions, { MoreSeparator } from './selectionBar/MoreActions'
import { MORE_SCREEN, type SelectionBarPanelControls } from './selectionBar/types'
import useAnnotationWordActions from './useAnnotationWordActions'
import useSelectionStrongWords from './useSelectionStrongWords'

/** Keys of the desktop annotation menu, shown beside each action. */
const ANNOTATION_SHORTCUTS = [
  'highlight',
  'note',
  'tags',
  'relation',
  'erase',
  'focus',
  'copy',
  'addToStudy',
] as const

// Its screens are named apart from those of the selected verses, which the panel showed before
const TAGS_SCREEN = 'annotation-tags'

/**
 * The annotation tools in the desktop selection menu, in the bar above the words being annotated:
 * the ways to mark them and the colors, then the actions of the selected verses, for words. The
 * bar stands at the verse annotation mode started from, then follows the words the reader selects
 * or the annotation they open. Escape lets go of the selected words, then of the selected
 * annotation, then ends the mode.
 */
export default function useAnnotationSelectionMenu(
  props: Omit<AnnotationToolbarProps, 'ref'>,
  answersKeys: boolean,
  controls: SelectionBarPanelControls,
  /** Writes the words in the Study on screen, at its cursor. */
  insertInStudy?: (words: StudyVerseData) => void
): SelectionMenuContent & { words?: StudyVerseData } {
  const {
    hasSelection,
    selection,
    onClearSelection,
    onClose,
    selectedAnnotation,
    onClearAnnotationSelection,
    onFocusVerses,
    tagsCount = 0,
    relationsCount = 0,
    annotatedVersion,
    entryVerseKey,
    isEnabled,
    verses = [],
  } = props
  const { t } = useTranslation()
  const theme = useTheme()
  const colorItems = useColorItems()
  const typeLabels = useAnnotationTypeLabels()
  const setColorPickerModal = useSetAtom(colorPickerModalAtom)
  const tools = useAnnotationTools(props, { openTags: () => controls.open(TAGS_SCREEN) })
  const strongWords = useSelectionStrongWords(annotatedVersion, tools.wordRanges, verses)
  const strongWordsMessage = useStrongWordsMessage(strongWords, annotatedVersion)
  const wordActions = useAnnotationWordActions(annotatedVersion, tools.wordRanges)
  const tags = useEntityTagsScreen('wordAnnotations', selectedAnnotation?.id ?? '')
  const hasWords = !tools.disabled && tools.wordRanges.length > 0

  const words = hasWords
    ? {
        title: tools.reference ?? '',
        content: getWordRangesExcerpt(tools.wordRanges, verses),
        version: annotatedVersion ?? '',
        verses: tools.verseKeys,
      }
    : undefined
  const insertWords = words && insertInStudy ? () => insertInStudy(words) : undefined

  // The bar stays by the last words or annotation chosen once they are let go of, until the mode
  // ends.
  const current = tools.verseKeys.length
    ? tools.verseKeys.join()
    : (selectedAnnotation?.verseKey ?? selection?.start.verseKey)
  const [lastVerses, setLastVerses] = useState(current)
  if (current && current !== lastVerses) setLastVerses(current)
  if (!isEnabled && lastVerses) setLastVerses(undefined)
  const verseKeys = (current ?? lastVerses ?? entryVerseKey ?? '').split(',')
  const version = selection?.version ?? annotatedVersion ?? ''

  // The tags screen belongs to one annotation: letting it go or choosing another one closes it.
  // Words just annotated open their new annotation's tags, if they were asked for.
  const previousAnnotationId = useRef(selectedAnnotation?.id)
  const leaveTags = useEffectEvent(() => {
    if (controls.current() === TAGS_SCREEN) controls.close()
  })
  useEffect(() => {
    if (previousAnnotationId.current) leaveTags()
    previousAnnotationId.current = selectedAnnotation?.id
  }, [selectedAnnotation?.id])

  const focusWords = () => onFocusVerses?.(tools.verseKeys)
  const applyColor = (color: string) => {
    if (!tools.disabled) tools.apply(color, tools.activeAnnotationType)
  }
  const addColor = () =>
    setColorPickerModal({ selectedColor: tools.selectedColor, onSelectColor: applyColor })
  const chooseType = (type: AnnotationType) => {
    tools.setActiveAnnotationType(type)
    // An open annotation takes the mark at once, in its own color
    if (selectedAnnotation) tools.apply(selectedAnnotation.color, type)
  }

  useEffect(() => {
    if (!answersKeys) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isEditingTarget(event.target)) return
      const screen = controls.current()
      if (matchShortcut(event, 'deselect')) {
        event.preventDefault()
        if (screen) controls.close()
        else if (hasSelection) onClearSelection()
        else if (selectedAnnotation) onClearAnnotationSelection?.()
        else onClose()
        return
      }
      // A form being filled in keeps its keys; « … » prints those of its actions
      if (event.repeat || (screen && screen !== MORE_SCREEN)) return
      const action = findShortcut(event, ANNOTATION_SHORTCUTS)
      const color = action === 'highlight' ? colorItems[(digitOf(event) ?? 0) - 1]?.key : undefined
      const handler =
        action === 'highlight' && color && !tools.disabled
          ? () => applyColor(color)
          : action === 'erase'
            ? tools.erase
            : action === 'note' && !tools.noteDisabled
              ? tools.openNote
              : action === 'tags' && !tools.tagsDisabled
                ? tools.openTags
                : action === 'relation' && !tools.relationsDisabled
                  ? tools.openRelations
                  : action === 'focus' && hasWords && onFocusVerses
                    ? focusWords
                    : // Copying text the reader selected by hand keeps the browser's behaviour.
                      action === 'copy' && hasWords && window.getSelection()?.isCollapsed !== false
                      ? wordActions.copy
                      : action === 'addToStudy'
                        ? insertWords
                        : undefined
      if (!handler) return
      event.preventDefault()
      controls.close()
      handler()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const reference: string = tools.reference ?? t('Sélectionnez des mots')
  const tint = (universe: 'notes' | 'tags' | 'study') =>
    resolveUniverseColors(theme.colors, universe).foreground
  const openAnnotationId = selectedAnnotation?.id
  const wordsId = openAnnotationId
    ? `annotation:${openAnnotationId}`
    : selection
      ? `words:${JSON.stringify([selection.start, selection.end])}`
      : `mode:${verseKeys.join()}`

  return {
    words,
    bar: {
      id: wordsId,
      target: {
        verseKeys,
        version,
        words: openAnnotationId
          ? { annotationId: openAnnotationId }
          : hasSelection
            ? 'selection'
            : undefined,
      },
      accessibilityLabel: `${t('Annotation')}, ${reference}`,
      empty: tools.disabled ? { message: reference, onClose } : undefined,
      marks: {
        items: typeLabels,
        active: tools.activeAnnotationType,
        color: tools.getColor(tools.activeAnnotationType),
        onSelect: chooseType,
      },
      colors: {
        label: t('Annoter'),
        items: colorItems,
        selected: tools.selectedColor,
        onSelect: applyColor,
        onAdd: addColor,
      },
      actions: [
        {
          id: 'note',
          name: selectedAnnotation?.noteId ? personalContentIcons.notes : 'file-plus',
          tintColor: tint('notes'),
          label: t('Note'),
          onPress: tools.openNote,
          disabled: tools.noteDisabled,
          isActive: !!selectedAnnotation?.noteId,
          shortcut: formatShortcut('note'),
        },
        {
          id: TAGS_SCREEN,
          name: personalContentIcons.tags,
          tintColor: tint('tags'),
          label: withCount(t('Étiquettes'), tagsCount),
          onPress: tools.openTags,
          disabled: tools.tagsDisabled,
          isActive: tagsCount > 0,
          shortcut: formatShortcut('tags'),
        },
        {
          id: 'copy',
          name: 'copy',
          label: t('Copier'),
          onPress: wordActions.copy,
          disabled: !hasWords,
          shortcut: formatShortcut('copy'),
        },
        ...(insertInStudy
          ? [
              {
                id: INSERT_ACTION,
                name: personalContentIcons.study,
                tintColor: tint('study'),
                label: t('study.insertInOpen'),
                onPress: () => insertWords?.(),
                disabled: !insertWords,
                shortcut: formatShortcut('addToStudy'),
              },
            ]
          : []),
        ...(selectedAnnotation && tools.erase
          ? [
              {
                id: 'erase',
                name: 'trash-2' as const,
                label: t('Supprimer'),
                onPress: tools.erase,
                shortcut: formatShortcut('erase'),
              },
            ]
          : []),
      ],
      study: {
        actions: [
          {
            id: 'focus',
            name: 'zoom-in',
            label: t('Approfondir'),
            onPress: focusWords,
            disabled: !hasWords || !onFocusVerses,
            isActive: tools.hasFocus,
            shortcut: formatShortcut('focus'),
          },
        ],
        words: {
          result: strongWords,
          message: strongWordsMessage,
          onOpen: wordActions.openWord,
        },
      },
    },
    panel: {
      screens: {
        [MORE_SCREEN]: {
          title: reference,
          width: 264,
          hideHeader: true,
          content: () => (
            <MoreActions controls={controls}>
              {run => (
                <>
                  <ActionItem
                    name="git-merge"
                    label={withCount(t('Relation'), relationsCount)}
                    onPress={run(tools.openRelations)}
                    disabled={tools.relationsDisabled}
                    isActive={relationsCount > 0}
                    shortcut={formatShortcut('relation')}
                  />
                  <ActionItem
                    name="share-2"
                    label={t('Partager')}
                    onPress={run(wordActions.share)}
                    disabled={!hasWords}
                  />
                  <ActionItem
                    name="droplet"
                    label={t('Ajouter une couleur')}
                    onPress={run(addColor)}
                  />
                  {!selectedAnnotation && (
                    <ActionItem
                      name="trash-2"
                      tintColor={theme.colors.quart}
                      label={t('Effacer')}
                      onPress={run(() => tools.erase?.())}
                      disabled={!tools.erase}
                      shortcut={formatShortcut('erase')}
                    />
                  )}
                  <MoreSeparator />
                  <ActionItem name="x" label={t('offlineSetup.done')} onPress={run(onClose)} />
                </>
              )}
            </MoreActions>
          ),
        },
        [TAGS_SCREEN]: {
          ...tags.screen,
          width: 320,
          headerContent: (
            <>
              <Box className="w-full px-3 overflow-hidden">
                <Text className="max-w-full text-[12px] text-tertiary" numberOfLines={1}>
                  {selectedAnnotation?.text ?? reference}
                </Text>
              </Box>
              {tags.screen.headerContent}
            </>
          ),
          // An annotation deleted from another device leaves nothing to tag.
          content: nav => (selectedAnnotation ? tags.screen.content(nav) : null),
        },
      },
      onClose: tags.reset,
    },
  }
}
