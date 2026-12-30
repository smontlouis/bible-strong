import { useContext, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { useAtomValue } from 'jotai/react'
import ContextualPanel from '~common/ContextualPanel'
import type { PanelController, PanelNavigation, PanelScreen } from '~common/ContextualPanel/types'
import type { SheetRef } from '~common/sheet'
import { TabCommandContext } from '~common/useTabCommands'
import { activeTabIdAtom } from '~state/tabs'
import type { SelectedVersesModalProps } from './SelectedVersesModal'
import useVerseSelectionMenu from './SelectedVersesModal/useVerseSelectionMenu'
import type { BibleSelectionMenuProps } from './BibleSelectionMenu'
import SelectionBar from './selectionBar/SelectionBar.web'
import { MORE_SCREEN, type SelectionBarPanelControls } from './selectionBar/types'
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

  // Of two readers side by side, only the active one shows its menu and answers its keys.
  const tabId = useContext(TabCommandContext)
  const activeTabId = useAtomValue(activeTabIdAtom)
  const isRequested = isWanted && (!tabId || tabId === activeTabId)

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

  const versesMenu = useVerseSelectionMenu(verses, isRequested && !isAnnotating, controls)
  const annotationMenu = useAnnotationSelectionMenu(
    annotation,
    isRequested && isAnnotating,
    controls
  )
  const { bar, panel, extra } = isAnnotating ? annotationMenu : versesMenu

  // The verse was pressed while writing: the field lets go of the keys, which now act on it.
  useEffect(() => {
    if (!isRequested) return controls.close()
    const { activeElement } = document
    if (activeElement instanceof HTMLElement && activeElement.isContentEditable) {
      activeElement.blur()
    }
  }, [isRequested, bar.id, controls])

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
      <SelectionBar ref={barRef} content={bar} isRequested={isRequested} panel={controls} />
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
