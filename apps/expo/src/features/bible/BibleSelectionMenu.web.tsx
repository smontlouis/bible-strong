import {
  useContext,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useAtomValue, useStore } from 'jotai/react'
import ContextualPanel from '~common/ContextualPanel'
import type { PanelController, PanelNavigation, PanelScreen } from '~common/ContextualPanel/types'
import type { SheetRef } from '~common/sheet'
import { TabCommandContext } from '~common/useTabCommands'
import { activeTabIdAtom, activeTabIndexAtom, tabsAtom, visibleTabIdsAtom } from '~state/tabs'
import type { SelectedVersesModalProps } from './SelectedVersesModal'
import useVerseSelectionMenu from './SelectedVersesModal/useVerseSelectionMenu'
import type { BibleSelectionMenuProps } from './BibleSelectionMenu'
import SelectionBar from './selectionBar/SelectionBar.web'
import { MORE_SCREEN, type SelectionBarPanelControls } from './selectionBar/types'
import { useStudyOnScreen } from '~features/studies/drag/useStudyOnScreen.web'
import { useInsertInStudy } from '~features/studies/drag/useInsertInStudy'
import { useWordsDrag } from '~features/studies/drag/useWordsDrag.web'
import { createVerseOperations } from '~features/studies/hooks/verseOperations'
import {
  isBlockingOverlayOpen,
  isEditingTarget,
} from '~features/keyboard-shortcuts/keyboardTargets'
import { matchShortcut } from '~features/keyboard-shortcuts/keymap'
import { useVerseDrag } from '~features/studies/drag/useVerseDrag.web'
import useAnnotationSelectionMenu from './useAnnotationSelectionMenu'

/**
 * The desktop form of the selection sheet: a thin bar above the selected verses or words, and a
 * panel for what it leaves out. Dragging a handle off selected verses keeps the bar and changes
 * what it holds, as the sheet does on a phone.
 */
export default function BibleSelectionMenu({ verses, ...props }: BibleSelectionMenuProps) {
  // A reader without personal data selects nothing
  if (!verses) return null
  return <SelectionMenu {...props} verses={verses} />
}

function SelectionMenu({
  ref,
  isAnnotating,
  verses,
  annotation,
}: BibleSelectionMenuProps & { verses: SelectedVersesModalProps }) {
  // A selection made before the window grew to the desktop width opens the menu at once
  const [isWanted, setRequested] = useState(
    () => isAnnotating || Object.keys(verses.selectedVerses).length > 0
  )

  // Every reader on screen shows the bar of its selection; only the active one answers the keys.
  const tabId = useContext(TabCommandContext)
  const store = useStore()
  const activeTabId = useAtomValue(activeTabIdAtom)
  const visibleTabIds = useAtomValue(visibleTabIdsAtom)
  const isActive = !tabId || tabId === activeTabId
  const isRequested = isWanted && (!tabId || visibleTabIds.includes(tabId))
  const answersKeys = isRequested && isActive
  // The bar is not in its tile, whose press makes it the active one
  const activate = () => {
    if (isActive) return
    const index = store.get(tabsAtom).findIndex(tab => tab.id === tabId)
    if (index >= 0) store.set(activeTabIndexAtom, index)
  }

  // The reader presents the menu at each change of the selection and dismisses it once empty.
  useImperativeHandle(ref, (): SheetRef => {
    const present = () => setRequested(true)
    const dismiss = () => setRequested(false)
    return {
      present,
      presentAt: present,
      resizeTo: () => {},
      dismiss,
      dismissThen: action => {
        dismiss()
        action()
      },
      close: dismiss,
      forceClose: dismiss,
    }
  })

  const barRef = useRef<HTMLDivElement>(null)
  const anchorRef = useRef<HTMLElement | null>(null)
  const controller = useRef<PanelController>(null)
  const navigation = useRef<PanelNavigation | null>(null)
  const screen = useRef<string | null>(null)
  const controls = useMemo((): SelectionBarPanelControls => {
    return {
      current: () => screen.current,
      // Under the button of the action, or « … » which holds it
      open: name => {
        const bar = barRef.current
        const find = (action: string) =>
          bar?.querySelector<HTMLElement>(`[data-action="${action}"]`) ?? null
        anchorRef.current = find(name) ?? find(MORE_SCREEN) ?? bar
        screen.current = name
        controller.current?.open?.(name)
      },
      enter: name => {
        screen.current = name
        navigation.current?.open(name)
      },
      close: () => controller.current?.dismiss(),
    }
  }, [])

  const getStudyOnScreen = useStudyOnScreen()
  const insertOps = useInsertInStudy()
  const { onSelectStudy, isSelectionMode } = verses
  const insertsInStudy = !!getStudyOnScreen && !!onSelectStudy && !isSelectionMode
  useVerseDrag({
    tabId,
    selectedVerses: verses.selectedVerses,
    version: verses.version,
    isEnabled: insertsInStudy && isRequested && !isAnnotating,
    barRef,
  })
  const insertInStudy = insertsInStudy
    ? () => {
        const studyId = getStudyOnScreen()
        if (studyId) void onSelectStudy(studyId, 'block')
      }
    : undefined
  const versesMenu = useVerseSelectionMenu(
    { ...verses, insertInStudy },
    answersKeys && !isAnnotating,
    controls
  )
  const annotationMenu = useAnnotationSelectionMenu(
    annotation,
    answersKeys && isAnnotating,
    controls,
    insertOps && (words => insertOps(createVerseOperations(words, 'block')))
  )
  useWordsDrag({
    tabId,
    words: annotationMenu.words,
    annotationId: annotation.selectedAnnotation?.id,
    isEnabled: !!insertOps && isRequested && isAnnotating,
    barRef,
  })
  // The Study was pressed after the verses, only to be read: the key still sends them there
  const insertFromStudy = useEffectEvent((event: KeyboardEvent) => {
    if (event.repeat || event.defaultPrevented || !matchShortcut(event, 'addToStudy')) return
    if (isEditingTarget(event.target) || isBlockingOverlayOpen()) return
    if (store.get(tabsAtom).find(tab => tab.id === activeTabId)?.type !== 'study') return
    const insert = isAnnotating
      ? annotationMenu.words && insertOps
        ? () => insertOps(createVerseOperations(annotationMenu.words!, 'block'))
        : undefined
      : insertInStudy
    if (!insert) return
    event.preventDefault()
    insert()
  })
  const isLeftForAnother = isRequested && !isActive
  useEffect(() => {
    if (!isLeftForAnother) return
    const onKeyDown = (event: KeyboardEvent) => insertFromStudy(event)
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isLeftForAnother])
  const { bar, panel, extra } = isAnnotating ? annotationMenu : versesMenu

  // The verse was pressed while writing: the field lets go of the keys, which now act on it.
  useEffect(() => {
    if (!answersKeys) return controls.close()
    const { activeElement } = document
    if (activeElement instanceof HTMLElement && activeElement.isContentEditable) {
      activeElement.blur()
    }
  }, [answersKeys, bar.id, controls])

  const screens = Object.fromEntries(
    Object.entries(panel.screens).map(([name, { content, ...rest }]): [string, PanelScreen] => [
      name,
      {
        ...rest,
        content: nav => {
          navigation.current = nav
          return content(nav)
        },
      },
    ])
  )

  return (
    <>
      <SelectionBar
        ref={barRef}
        content={bar}
        isRequested={isRequested}
        isActive={isActive}
        onActivate={activate}
        panel={controls}
      />
      <ContextualPanel
        controllerRef={controller}
        anchorRef={anchorRef}
        trigger={null}
        accessibilityLabel={bar.accessibilityLabel}
        initialScreen={MORE_SCREEN}
        screens={screens}
        placement="bottom end"
        onClose={() => {
          screen.current = null
          panel.onClose()
        }}
      />
      {extra}
    </>
  )
}
