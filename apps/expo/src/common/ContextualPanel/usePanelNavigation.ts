import { useRef, useState } from 'react'
import type { ContextualPanelProps, PanelScreen } from './types'
export function usePanelNavigation({
  initialScreen,
  initialStack,
  screens,
  onClose,
  onOpen,
}: ContextualPanelProps) {
  const [isOpen, setOpen] = useState(false)
  const openRef = useRef(false)
  const nextScreen = useRef(0)
  const [inlineScreens, setInlineScreens] = useState<Record<string, PanelScreen>>({})
  const [history, setHistory] = useState([initialScreen])
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward')
  const screen =
    screens[history[history.length - 1]] ??
    inlineScreens[history[history.length - 1]] ??
    screens[initialScreen]
  const close = () => {
    if (!openRef.current) return
    openRef.current = false
    setOpen(false)
    setHistory([initialScreen])
    setInlineScreens({})
    onClose?.()
  }
  return {
    frames: history.map((name, index) => ({
      key: history.slice(0, index + 1).join('/'),
      screen: screens[name] ?? inlineScreens[name] ?? screens[initialScreen],
    })),
    isOpen,
    screen,
    screenKey: history.join('/'),
    direction,
    canGoBack: history.length > 1,
    /** Opens the panel, on another of its screens when one is named. */
    present: (name?: unknown) => {
      if (openRef.current) return
      openRef.current = true
      onOpen?.()
      // A button gives its press event
      const named = typeof name === 'string' && screens[name] ? name : undefined
      if (named) screens[named].onEnter?.()
      setHistory(named ? [named] : initialStack?.length ? initialStack : [initialScreen])
      setDirection('forward')
      setOpen(true)
    },
    navigation: {
      openScreen: (screen: PanelScreen) => {
        const key = `inline-screen-${++nextScreen.current}`
        setInlineScreens(current => ({ ...current, [key]: screen }))
        setDirection('forward')
        setHistory(current => [...current, key])
      },
      open: (name: string) => {
        if (screens[name]) {
          screens[name].onEnter?.()
          setDirection('forward')
          setHistory(current => [...current, name])
        }
      },
      back: () => {
        if (history.length <= 1) return
        setDirection('backward')
        setHistory(current => current.slice(0, -1))
      },
      close,
      // Web panels close at once; the native panel waits for its sheet (see index.tsx).
      closeThen: (action: () => void) => {
        close()
        action()
      },
    },
  }
}
