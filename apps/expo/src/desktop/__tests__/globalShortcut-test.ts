import { acceleratorKeys, acceleratorOf } from '../globalShortcut'

jest.mock('../call', () => ({ call: jest.fn() }))

const press = (
  code: string,
  modifiers: Partial<Record<'meta' | 'ctrl' | 'alt' | 'shift', boolean>> = {}
) => ({
  code,
  metaKey: !!modifiers.meta,
  ctrlKey: !!modifiers.ctrl,
  altKey: !!modifiers.alt,
  shiftKey: !!modifiers.shift,
})

describe('acceleratorOf', () => {
  it('names the physical key with its modifiers, in the shell’s words', () => {
    expect(acceleratorOf(press('KeyB', { meta: true, shift: true }))).toBe('Super+Shift+KeyB')
    expect(acceleratorOf(press('Digit1', { ctrl: true, alt: true }))).toBe('Control+Alt+Digit1')
  })

  it('waits while only modifiers are held', () => {
    expect(acceleratorOf(press('MetaLeft', { meta: true }))).toBeUndefined()
    expect(acceleratorOf(press('ShiftRight', { shift: true }))).toBeUndefined()
  })
})

describe('acceleratorKeys', () => {
  it('prints the keys in each platform’s order', () => {
    expect(acceleratorKeys('Super+Shift+KeyB', true)).toEqual(['⇧', '⌘', 'B'])
    expect(acceleratorKeys('Control+Alt+Space', false)).toEqual(['Ctrl', 'Alt', '␣'])
  })

  it('takes the letter of the reader’s layout when the webview knows it', () => {
    expect(acceleratorKeys('Control+KeyQ', false, new Map([['KeyQ', 'a']]))).toEqual(['Ctrl', 'A'])
  })
})
