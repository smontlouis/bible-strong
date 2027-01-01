import { useSetAtom } from 'jotai/react'
import { useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { personalContentIcons } from '~common/personalContent'
import { useEntityTagsScreen } from '~common/ContextualPanel/useEntityTagsScreen'
import Text from '~common/ui/Text'
import { useBibleBookmarkScreens } from '~features/bookmarks/useBibleBookmarkScreens'
import AddToStudyAction from '~features/studies/AddToStudyAction'
import { useAddToStudyScreens } from '~features/studies/useAddToStudyScreens'
import { INSERT_ACTION } from '~features/studies/drag/insertAction'
import { pointOutTab } from '~features/app-switcher/tabPages.web'
import { isEditingTarget } from '~features/keyboard-shortcuts/keyboardTargets'
import {
  digitOf,
  findShortcut,
  formatShortcut,
  matchShortcut,
} from '~features/keyboard-shortcuts/keymap'
import { useColorItems } from '~helpers/useHighlightColors'
import { colorPickerModalAtom } from '~state/app'
import { useTheme } from '~themes/ThemeProvider'
import { resolveUniverseColors } from '~themes/universeColors'
import verseToReference from '../../../helpers/verseToReference'
import { useHighlightColorEditor } from '../ColorCirclesBar'
import { getSelectedVersesBookmarkLocation } from '../selectedVersesActions'
import MoreActions, { MoreSeparator } from '../selectionBar/MoreActions'
import {
  MORE_SCREEN,
  type SelectionBarAction,
  type SelectionBarContent,
  type SelectionBarPanel,
  type SelectionBarPanelControls,
} from '../selectionBar/types'
import useResourcesBeside from '../selectionBar/useResourcesBeside.web'
import ActionItem from './components/ActionItem'
import { useStudyActions } from './components/StudyTab'
import VerseBookmarkAction from './components/VerseBookmarkAction'
import useVerseActions from './hooks/useVerseActions'
import useVerseActiveStates from './hooks/useVerseActiveStates'
import type { SelectedVersesModalProps } from './types'

const SELECTION_SHORTCUTS = [
  'highlight',
  'removeHighlight',
  'note',
  'tags',
  'link',
  'relation',
  'bookmark',
  'addToStudy',
  'focus',
  'lexicon',
  'dictionary',
  'topics',
  'references',
  'commentary',
  'compare',
  'copy',
  'selectAll',
] as const

type SelectionShortcutId = (typeof SELECTION_SHORTCUTS)[number]

export type SelectionMenuContent = {
  bar: SelectionBarContent
  panel: SelectionBarPanel
  /** What the menu shows elsewhere than in its bar and its panel. */
  extra?: ReactNode
}

/** The verses in reading order: the reader may have pressed the last one first. */
const sortVerseKeys = (verseKeys: string[]) =>
  verseKeys
    .map(key => ({ key, place: key.split('-').map(Number) }))
    .sort(({ place: a }, { place: b }) => a[0] - b[0] || a[1] - b[1] || (a[2] ?? 0) - (b[2] ?? 0))
    .map(({ key }) => key)

/**
 * The selected verses in the desktop selection menu: what the sheet holds, in a bar above the
 * first verse. Its keys act on the selection while its reader is the active one. Escape ends the selection; closing
 * the bar's panel does not, since the selection also leads the tabs beside the reader.
 */
export default function useVerseSelectionMenu(
  {
    ref,
    isSelectionMode,
    selectedVerseHighlightColor,
    onChangeResourceType,
    onCreateNoteClick,
    onCreateLinkClick,
    onCreateStudyRelationClick,
    addHighlight,
    removeHighlight,
    clearSelectedVerses,
    selectedVerses,
    selectAllVerses,
    version,
    onAddToStudy,
    onSelectStudy,
    onAddBookmark,
    onPinVerses,
    onExportPassage,
    focusVerses,
    insertInStudy,
  }: SelectedVersesModalProps & {
    /** Writes the verses in the study on screen, at its cursor. */
    insertInStudy?: () => void
  },
  answersKeys: boolean,
  controls: SelectionBarPanelControls
): SelectionMenuContent {
  const { t } = useTranslation()
  const theme = useTheme()
  const setColorPickerModal = useSetAtom(colorPickerModalAtom)
  const reference = verseToReference(selectedVerses)
  const activeStates = useVerseActiveStates({ selectedVerses, focusVerses })
  const verseActions = useVerseActions({
    selectedVerses,
    version,
    isSelectionMode,
    onClose: () => ref?.current?.close(),
    onChangeResourceType,
  })
  const { copyToClipboard } = verseActions

  const tags = useEntityTagsScreen('highlights', selectedVerses)
  const location = getSelectedVersesBookmarkLocation(selectedVerses)
  const bookmark = useBibleBookmarkScreens(
    location?.book ?? 1,
    location?.chapter ?? 1,
    version,
    location?.verse
  )
  const study = useAddToStudyScreens({ onSelect: onSelectStudy, reference })

  const verseKeys = sortVerseKeys(Object.keys(selectedVerses))
  const moreThanOneVerseSelected = verseKeys.length > 1
  const single = !moreThanOneVerseSelected
  const beside = useResourcesBeside()
  const studyActions: SelectionBarAction[] = useStudyActions({
    ...verseActions,
    onPinVerses,
    hasFocus: activeStates.hasFocus,
    moreThanOneVerseSelected,
  }).map(action => {
    const tabId = beside.get(action.id)
    // Shown beside, it already follows these verses: opening it again would say nothing more
    return tabId
      ? { ...action, isBeside: true, onPress: () => pointOutTab(tabId, theme.colors.primary) }
      : action
  })
  const { editColor, colorEditor } = useHighlightColorEditor()

  // The digits pick the colours in the order of the bar.
  const colorItems = useColorItems({ includeTypes: true })
  const chooseColor = (color: string) => {
    if (color === selectedVerseHighlightColor) removeHighlight()
    else addHighlight(color)
  }
  const addColor = () =>
    setColorPickerModal({
      selectedColor: selectedVerseHighlightColor ?? undefined,
      onSelectColor: addHighlight,
    })
  const studyShortcuts = Object.fromEntries(
    studyActions.map(({ id, disabled, onPress }) => [id, disabled ? undefined : onPress])
  )
  const shortcuts: Partial<Record<SelectionShortcutId, (event: KeyboardEvent) => void>> = {
    ...studyShortcuts,
    highlight: event => {
      const color = colorItems[(digitOf(event) ?? 0) - 1]?.key
      if (color) chooseColor(color)
    },
    removeHighlight: selectedVerseHighlightColor ? removeHighlight : undefined,
    note: onCreateNoteClick,
    tags: () => controls.open('tags'),
    link: onCreateLinkClick,
    relation: onCreateStudyRelationClick,
    bookmark: single && location ? () => controls.open('bookmark') : undefined,
    addToStudy: insertInStudy ?? (study.available ? () => controls.open('study') : onAddToStudy),
    copy: copyToClipboard,
    selectAll: selectAllVerses,
  }

  useEffect(() => {
    if (!answersKeys) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isEditingTarget(event.target)) return
      const screen = controls.current()
      if (matchShortcut(event, 'deselect')) {
        event.preventDefault()
        if (screen) controls.close()
        else clearSelectedVerses()
        return
      }
      // A form being filled in keeps its keys; « … » prints those of its actions
      if (event.repeat || (screen && screen !== MORE_SCREEN)) return
      const action = findShortcut(event, SELECTION_SHORTCUTS)
      const handler = action && shortcuts[action]
      // Copying text the reader selected by hand keeps the browser's behaviour.
      if (!handler || (action === 'copy' && !window.getSelection()?.isCollapsed)) return
      event.preventDefault()
      controls.close()
      handler(event)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const tint = (universe: 'notes' | 'tags' | 'links' | 'study') =>
    resolveUniverseColors(theme.colors, universe).foreground

  return {
    bar: {
      id: `${version}:${verseKeys.join()}`,
      target: { verseKeys, version },
      accessibilityLabel: reference,
      colors: {
        label: t('Surligner'),
        items: colorItems,
        selected: selectedVerseHighlightColor ?? undefined,
        onSelect: chooseColor,
        onEdit: editColor,
        onAdd: addColor,
      },
      actions: [
        {
          id: 'note',
          name: 'file-plus',
          tintColor: tint('notes'),
          label: t('Note'),
          onPress: onCreateNoteClick,
          shortcut: formatShortcut('note'),
        },
        {
          id: 'tags',
          name: personalContentIcons.tags,
          tintColor: tint('tags'),
          label: t('Étiquettes'),
          onPress: () => controls.open('tags'),
          isActive: tags.hasTags,
          shortcut: formatShortcut('tags'),
        },
        {
          id: 'copy',
          name: 'copy',
          label: t('Copier'),
          onPress: copyToClipboard,
          shortcut: formatShortcut('copy'),
        },
        ...(insertInStudy
          ? [
              {
                id: INSERT_ACTION,
                name: personalContentIcons.study,
                tintColor: tint('study'),
                label: t('study.insertInOpen'),
                onPress: insertInStudy,
                shortcut: formatShortcut('addToStudy'),
              },
            ]
          : []),
      ],
      study: {
        actions: studyActions,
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
                    name={personalContentIcons.links}
                    tintColor={tint('links')}
                    label={t('Lien')}
                    onPress={run(onCreateLinkClick)}
                    shortcut={formatShortcut('link')}
                  />
                  <ActionItem
                    name="git-merge"
                    label={t('Relation')}
                    onPress={run(onCreateStudyRelationClick)}
                    shortcut={formatShortcut('relation')}
                  />
                  <VerseBookmarkAction
                    selectedVerses={selectedVerses}
                    version={version}
                    onPress={onAddBookmark}
                    disabled={moreThanOneVerseSelected}
                    isActive={activeStates.hasBookmark}
                  />
                  <AddToStudyAction
                    onPress={run(onAddToStudy)}
                    onSelect={onSelectStudy}
                    reference={reference}
                  />
                  <ActionItem
                    name="droplet"
                    label={t('Ajouter une couleur')}
                    onPress={run(addColor)}
                  />
                  <MoreSeparator />
                  <ActionItem
                    name="share-2"
                    label={t('Partager')}
                    onPress={run(verseActions.shareVerse)}
                  />
                  <ActionItem
                    name="download"
                    label={t('app.export')}
                    onPress={run(onExportPassage)}
                  />
                  <ActionItem
                    name="check-square"
                    label={t('Tout sélect.')}
                    onPress={run(selectAllVerses)}
                    shortcut={formatShortcut('selectAll')}
                  />
                  <MoreSeparator />
                  <ActionItem
                    name="x"
                    label={t('shortcutGuide.deselect')}
                    onPress={run(clearSelectedVerses)}
                    shortcut={formatShortcut('deselect')}
                  />
                </>
              )}
            </MoreActions>
          ),
        },
        tags: {
          ...tags.screen,
          width: 320,
          headerContent: (
            <>
              <Text className="px-3 text-[12px] text-tertiary">{reference}</Text>
              {tags.screen.headerContent}
            </>
          ),
        },
        ...Object.fromEntries(
          Object.entries(bookmark.screens).map(([name, screen]) => [
            name,
            {
              ...screen,
              width: 360,
              ...(name === 'bookmark' ? { onEnter: bookmark.prepare } : {}),
            },
          ])
        ),
        ...Object.fromEntries(
          Object.entries(study.screens).map(([name, screen]) => [name, { ...screen, width: 340 }])
        ),
      },
      onClose: () => {
        tags.reset()
        study.reset()
      },
    },
    extra: colorEditor,
  }
}
