import { useEffect, useImperativeHandle, useRef } from 'react'
import { Sheet, SheetHeader, SheetScrollView, type SheetRef } from '~common/sheet'
import { TouchableBox } from '~common/ui/Box'
import type { ContextualPanelProps } from './types'
import { usePanelNavigation } from './usePanelNavigation'
import PanelTransition from './PanelTransition'
export default function ContextualPanel(props: ContextualPanelProps) {
  const panel = usePanelNavigation(props)
  const ref = useRef<SheetRef>(null)
  const navigation = {
    ...panel.navigation,
    closeThen: (action: () => void) => {
      const sheet = ref.current
      if (sheet) sheet.dismissThen(action)
      panel.navigation.close()
      if (!sheet) action()
    },
  }
  useImperativeHandle(props.controllerRef, () => ({
    present: () => (panel.isOpen ? panel.navigation.close() : panel.present()),
    dismiss: panel.navigation.close,
    open: panel.present,
  }))
  useEffect(() => {
    if (panel.isOpen) ref.current?.present()
    else ref.current?.dismiss()
  }, [panel.isOpen])
  return (
    <>
      {/* No trigger: a button elsewhere opens the panel, by its controller. */}
      {!(props.controllerRef && props.trigger == null) && (
        <TouchableBox
          accessibilityRole="button"
          accessibilityLabel={props.accessibilityLabel}
          onPress={panel.present}
          style={
            props.triggerSize
              ? {
                  width: props.triggerSize,
                  height: props.triggerSize,
                  alignItems: 'center',
                  justifyContent: 'center',
                }
              : undefined
          }
        >
          {props.trigger}
        </TouchableBox>
      )}
      <Sheet
        ref={ref}
        onDismiss={panel.navigation.close}
        header={
          <PanelTransition key={panel.screenKey} direction={panel.direction}>
            <SheetHeader
              title={panel.screen.title}
              hasBackButton={panel.canGoBack}
              onBackPress={panel.navigation.back}
              rightComponent={panel.screen.headerRight}
            >
              {panel.screen.headerContent}
            </SheetHeader>
          </PanelTransition>
        }
      >
        <SheetScrollView key={panel.screenKey}>
          <PanelTransition direction={panel.direction}>
            {panel.screen.content(navigation)}
          </PanelTransition>
        </SheetScrollView>
      </Sheet>
    </>
  )
}
