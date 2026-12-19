import { call } from './call'

// The optional shortcut that brings the desktop app forward from any other app
// (`apps/desktop/src-tauri/src/global_shortcut.rs`).

/** What the shell keeps: the combination, and whether the system let it register at launch. */
export type GlobalShortcutState = { shortcut: string | null; registered: boolean }

export type GlobalShortcutError = 'needsModifier' | 'invalid' | 'taken'

const ERRORS: Record<string, GlobalShortcutError> = {
  GLOBAL_SHORTCUT_NEEDS_MODIFIER: 'needsModifier',
  GLOBAL_SHORTCUT_INVALID: 'invalid',
  GLOBAL_SHORTCUT_TAKEN: 'taken',
}

export const readGlobalShortcut = () => call<GlobalShortcutState>('global_shortcut_get')

/** Sets the combination, or clears it with `null`. Rejects with a `GlobalShortcutError`. */
export const setGlobalShortcut = async (shortcut: string | null) => {
  try {
    await call('global_shortcut_set', { shortcut })
  } catch (error) {
    throw ERRORS[(error as Error).message] ?? 'invalid'
  }
}

type KeyEvent = Pick<KeyboardEvent, 'code' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>

const MODIFIER_CODES = /^(Meta|OS|Control|Alt|Shift)(Left|Right)?$|^(CapsLock|Fn|AltGraph)$/

/**
 * The combination of a key press, in the shell's words (`Super+Shift+KeyB`): the physical key,
 * as the system registers it. Undefined while only modifiers are held.
 */
export function acceleratorOf(event: KeyEvent): string | undefined {
  if (!event.code || MODIFIER_CODES.test(event.code)) return undefined
  const parts: string[] = []
  if (event.metaKey) parts.push('Super')
  if (event.ctrlKey) parts.push('Control')
  if (event.altKey) parts.push('Alt')
  if (event.shiftKey) parts.push('Shift')
  parts.push(event.code)
  return parts.join('+')
}

const KEY_NAMES: Record<string, string> = {
  Space: '␣',
  Enter: '↩',
  Backspace: '⌫',
  Tab: '⇥',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Escape: 'Esc',
}

/** The key's label: the letter of the reader's layout where the webview knows it. */
const keyLabel = (code: string, layout?: Map<string, string>) => {
  const fromLayout = layout?.get(code)
  if (fromLayout && fromLayout.trim()) return fromLayout.toUpperCase()
  return KEY_NAMES[code] ?? code.replace(/^(Key|Digit|Numpad)/, '')
}

/** The combination as printed on keycaps, in the platform's order: `['⇧', '⌘', 'B']`. */
export function acceleratorKeys(accelerator: string, mac: boolean, layout?: Map<string, string>) {
  const parts = accelerator.split('+')
  const has = (name: string) => parts.includes(name)
  const code = parts[parts.length - 1]
  const keys: string[] = []
  if (mac) {
    if (has('Control')) keys.push('⌃')
    if (has('Alt')) keys.push('⌥')
    if (has('Shift')) keys.push('⇧')
    if (has('Super')) keys.push('⌘')
  } else {
    if (has('Control')) keys.push('Ctrl')
    if (has('Super')) keys.push('Win')
    if (has('Alt')) keys.push('Alt')
    if (has('Shift')) keys.push('⇧')
  }
  keys.push(keyLabel(code, layout))
  return keys
}
