import React from 'react'

/**
 * Plugs a list into the sheet around it (TrueSheet's `scrollableRef`), which wires nested
 * scrolling and keeps the end of the list above the keyboard. The first vertical list to mount
 * wins. Kept apart from `~common/sheet` so lists can use it without loading the native sheet:
 * outside a native sheet (web, a panel, tests) it does nothing.
 */
export type RegisterSheetScrollable = (owner: object, instance: object | null) => void

export const SheetScrollableContext = React.createContext<RegisterSheetScrollable>(() => {})

const assignRef = <T>(ref: React.Ref<T> | undefined, value: T | null) => {
  if (typeof ref === 'function') ref(value)
  else if (ref) (ref as React.RefObject<T | null>).current = value
}

/**
 * Ref for a list rendered in a sheet: plugs it into the sheet and forwards it to `forwardedRef`.
 * The `Sheet*` lists already use it.
 */
export const useSheetScrollableRef = <T extends object>(
  forwardedRef?: React.Ref<T>,
  enabled = true
) => {
  const registerScrollable = React.useContext(SheetScrollableContext)
  const ownerRef = React.useRef({})

  return React.useCallback(
    (instance: T | null) => {
      if (enabled) registerScrollable(ownerRef.current, instance)
      assignRef(forwardedRef, instance)
    },
    [enabled, forwardedRef, registerScrollable]
  )
}
