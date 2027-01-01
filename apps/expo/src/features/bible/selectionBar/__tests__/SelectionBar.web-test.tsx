/**
 * @jest-environment jsdom
 */
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import SelectionBar from '../SelectionBar.web'
import type { SelectionBarContent, SelectionBarPanelControls } from '../types'

let mockReaderWidth = 700
jest.mock('../useBarPlacement.web', () => ({ __esModule: true, default: () => mockReaderWidth }))
jest.mock('../selectionBar.css', () => ({}), { virtual: true })
jest.mock('expo-image', () => ({ Image: () => null }))
jest.mock('react-native', () => ({ ActivityIndicator: () => null, Platform: { OS: 'web' } }))
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))
jest.mock('~common/ui/Icon', () => ({ FeatherIcon: () => null }))
jest.mock('~helpers/webFontFamily', () => ({ webFontFamily: (name: string) => name }))
jest.mock('~themes/ThemeProvider', () => ({
  useTheme: () => ({ colors: { primary: '#5983f0' }, fontFamily: { text: 'text' } }),
}))
jest.mock('../../AnnotationPreview', () => ({ AnnotationMark: () => null }))
jest.mock('../../StrongWordCard', () => ({ getStrongWordCaption: () => 'H430' }))

const action = (id: string) => ({ id, label: id, onPress: jest.fn() })
const panel: SelectionBarPanelControls = {
  current: () => null,
  open: jest.fn(),
  enter: jest.fn(),
  close: jest.fn(),
}

const makeContent = (id = 'verse-4'): SelectionBarContent => ({
  id,
  target: { verseKeys: ['24-5-4'], version: 'LSG' },
  accessibilityLabel: 'Jérémie 5:4',
  colors: {
    label: 'Surligner',
    items: [
      { key: 'color1', hex: '#81ecec' },
      { key: 'color2', hex: '#ff7675' },
    ],
    selected: 'color2',
    onSelect: jest.fn(),
    onEdit: jest.fn(),
    onAdd: jest.fn(),
  },
  actions: [action('note'), action('tags'), action('copy')],
  study: { actions: [action('focus'), { ...action('lexicon'), disabled: true }] },
})

describe('SelectionBar', () => {
  let root: Root
  const ref = React.createRef<HTMLDivElement>()
  const onActivate = jest.fn()

  const render = (content: SelectionBarContent, isActive = true) =>
    act(() =>
      root.render(
        <SelectionBar
          ref={ref as React.RefObject<HTMLDivElement | null>}
          content={content}
          isRequested
          isActive={isActive}
          onActivate={onActivate}
          panel={panel}
        />
      )
    )
  const labels = () =>
    [...document.querySelectorAll('[role="toolbar"] button')].map(button =>
      button.getAttribute('aria-label')
    )
  const press = (label: string) =>
    act(() =>
      document
        .querySelector(`[role="toolbar"] button[aria-label="${label}"]`)
        ?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    )

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
    mockReaderWidth = 700
    window.matchMedia = jest.fn(query => ({ matches: query.includes('reduced-motion') })) as never
    globalThis.ResizeObserver = class {
      observe() {}
      disconnect() {}
      unobserve() {}
    }
    root = createRoot(document.body.appendChild(document.createElement('div')))
  })
  afterEach(() => {
    act(() => root.unmount())
    document.body.innerHTML = ''
  })

  it('lines up the colors, the first actions, the study and the rest', () => {
    const content = makeContent()
    render(content)
    expect(labels()).toEqual([
      'accessibility.colorOption',
      'accessibility.colorOption',
      'note',
      'tags',
      'copy',
      'tabs.study',
      'Plus',
    ])
    press('note')
    expect(content.actions[0].onPress).toHaveBeenCalledTimes(1)
    press('Plus')
    expect(panel.open).toHaveBeenCalledWith('actions')
  })

  it('opens the study in place, and comes back with Escape without letting the verse go', () => {
    const deselect = jest.fn()
    window.addEventListener('keydown', deselect)
    render(makeContent())
    press('tabs.study')
    expect(labels()).toEqual(['tabs.study', 'focus', 'lexicon'])
    act(() => {
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      )
    })
    expect(labels()).toContain('note')
    expect(deselect).not.toHaveBeenCalled()
    window.removeEventListener('keydown', deselect)
  })

  it('beside the active reader, leaves it the keys and asks to take over when pressed', () => {
    render(makeContent())
    press('tabs.study')
    render(makeContent(), false)
    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    act(() => {
      document.body.dispatchEvent(escape)
    })
    expect(escape.defaultPrevented).toBe(false)
    expect(labels()).toEqual(['tabs.study', 'focus', 'lexicon'])
    act(() => {
      ref.current?.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    })
    expect(onActivate).toHaveBeenCalled()
  })

  it('shows the first actions again on another verse', () => {
    render(makeContent())
    press('tabs.study')
    render(makeContent('verse-5'))
    expect(labels()).toContain('note')
  })

  it('keeps the colors behind one button in a narrow tile', () => {
    mockReaderWidth = 320
    const content = makeContent()
    content.colors.items = ['a', 'b', 'c', 'd', 'e'].map(key => ({ key, hex: '#fff', name: key }))
    render(content)
    expect(labels()).toEqual(['Surligner', 'note', 'tags', 'copy', 'tabs.study', 'Plus'])
    press('Surligner')
    expect(labels()).toEqual(['Retour', 'a', 'b', 'c', 'd', 'e', 'Ajouter une couleur'])
    press('c')
    expect(content.colors.onSelect).toHaveBeenCalledWith('c')
    expect(labels()).toContain('Surligner')
  })

  it('changes a color with the other button of the mouse', () => {
    const content = makeContent()
    render(content)
    act(() => {
      document
        .querySelector('.bs-bar-dot')
        ?.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))
    })
    expect(content.colors.onEdit).toHaveBeenCalledWith('color1')
    expect(content.colors.onSelect).not.toHaveBeenCalled()
  })
})
