import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useAtomValue } from 'jotai/react'
import { personalContentIcons } from '~common/personalContent'
import { FeatherIcon } from '~common/ui/Icon'
import {
  isBlockingOverlayOpen,
  isEditingTarget,
} from '~features/keyboard-shortcuts/keyboardTargets'
import { matchShortcut, formatShortcut } from '~features/keyboard-shortcuts/keymap'
import { webFontFamily } from '~helpers/webFontFamily'
import { useTheme } from '~themes/ThemeProvider'
import { resolveUniverseColors } from '~themes/universeColors'
import { activeTabIdAtom } from '~state/tabs'
import { webThemeVariables } from '~themes/webThemeVariables'
import {
  createItemOperations,
  createQuoteOperations,
  getQuoteTitle,
  type StudyItemContent,
  type StudyQuoteSource,
} from '../studyQuotes'
import { getExcerpt } from './quoteExcerpt'
import { getScroller, startStudyDrag } from './studyDrag.web'
import { useGrabCursor } from './useGrabCursor.web'
import { useInsertInStudy } from './useInsertInStudy'
import '~features/bible/selectionBar/selectionBar.css'

const SOURCE = 'data-study-source'
const ITEM = 'data-study-item'
const MARGIN = 8
/** Presses this close together take a word, then its paragraph. */
const MULTIPLE_CLICK_MS = 500

const PAGE = 'data-study-page'

const readItem = (element: Element, attribute = ITEM) =>
  JSON.parse(element.getAttribute(attribute) ?? '') as StudyItemContent

/** What the page of a Tab is about, when it is one thing: an article, a word, a section. */
const findPageItem = (tabId: string) =>
  [...document.querySelectorAll(`[data-tab-surface="${CSS.escape(tabId)}"] [${PAGE}]`)].findLast(
    element => !element.closest('[inert]') && element.firstElementChild?.checkVisibility()
  )

const elementOf = (node: Node | null) => (node instanceof Element ? node : node?.parentElement)

type Quote = { text: string; source: StudyQuoteSource; range: Range; host: Element }

/** The words selected in a text that can be quoted, all of them in it. */
const readQuote = (): Quote | null => {
  const selection = window.getSelection()
  if (!selection?.rangeCount || selection.isCollapsed) return null
  const range = selection.getRangeAt(0)
  const host = elementOf(range.startContainer)?.closest(`[${SOURCE}]`)
  if (!host) return null
  // Three presses take a paragraph, up to the very start of what follows it
  if (!host.contains(range.endContainer) && range.endOffset !== 0) return null
  const text = selection.toString().trim()
  if (!text) return null
  return {
    text: getExcerpt(range, text, host),
    range,
    host,
    source: JSON.parse(host.getAttribute(SOURCE) ?? ''),
  }
}

const isOnQuote = ({ range, host }: Quote, { clientX: x, clientY: y, target }: PointerEvent) =>
  target instanceof Node &&
  host.contains(target) &&
  [...range.getClientRects()].some(
    ({ left, top, right, bottom }) => x >= left && x <= right && y >= top && y <= bottom
  )

/** Above the first line of the words, below the last one without room; null once out of sight. */
const placeAt = ({ range, host }: Quote, width: number, height: number) => {
  const rects = [...range.getClientRects()].filter(rect => rect.width && rect.height)
  if (!rects.length || host.closest('[inert]')) return null
  const page = getScroller(host)?.getBoundingClientRect()
  const top = Math.max(page?.top ?? 0, 0)
  const bottom = Math.min(page?.bottom ?? Infinity, window.innerHeight)
  const left = page?.left ?? 0
  const right = page?.right ?? window.innerWidth
  const first = rects[0]
  const last = rects[rects.length - 1]
  if (last.bottom < top || first.top > bottom) return null
  let y = first.top - height - MARGIN
  if (y < top + MARGIN) y = last.bottom + MARGIN
  // Words longer than the page: over them, where they are read
  if (y + height > bottom - MARGIN) y = top + MARGIN
  const x = first.left + first.width / 2 - width / 2
  return {
    x: Math.max(left + MARGIN, Math.min(x, right - width - MARGIN)),
    y,
  }
}

/**
 * With a Study on screen, the words selected in a commentary, an article or an answer of Strobi
 * are quoted in it by a button above them, the key of the verses, or by dragging them to a line.
 * What is marked as an item is dragged there whole; that of the page read answers the key too.
 */
export default function StudyQuoteLayer() {
  const insert = useInsertInStudy()
  return insert ? <QuoteBar insert={insert} /> : null
}

function QuoteBar({ insert }: { insert: NonNullable<ReturnType<typeof useInsertInStudy>> }) {
  const { t } = useTranslation()
  const theme = useTheme()
  const activeTabId = useAtomValue(activeTabIdAtom)
  const [quote, setQuote] = useState<Quote | null>(null)
  const barRef = useRef<HTMLDivElement>(null)

  const insertQuote = () => {
    const current = readQuote() ?? quote
    if (!current) return
    insert(createQuoteOperations(current))
    window.getSelection()?.removeAllRanges()
    setQuote(null)
  }

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.repeat || event.defaultPrevented || !matchShortcut(event, 'addToStudy')) return
    if (isEditingTarget(event.target) || isBlockingOverlayOpen()) return
    const page = quote ? undefined : findPageItem(activeTabId)
    if (!quote && !page) return
    event.preventDefault()
    event.stopPropagation()
    if (page) insert(createItemOperations(readItem(page, PAGE)))
    else insertQuote()
  })

  useEffect(() => {
    let isPressed = false
    let release: (() => void) | undefined
    let pressedAt = -Infinity
    /** Words pressed to be dragged: a mere click lets go of them, as it does of any selection. */
    let isHeld = false
    const update = () => {
      // Drawn first, then offered: the bar never stands in the way of the words
      if (!isPressed) setQuote(readQuote())
    }
    const hold = (point: Pick<PointerEvent, 'clientX' | 'clientY'>, held: Quote) =>
      startStudyDrag(point, {
        title: getQuoteTitle(held.source),
        text: held.text,
        load: async () => {
          isHeld = false
          setQuote(null)
          return createQuoteOperations(held)
        },
      })
    const press = (event: PointerEvent) => {
      const isMouse = event.button === 0 && event.pointerType !== 'touch'
      const words = isMouse ? readQuote() : null
      if (barRef.current?.contains(event.target as Node)) {
        if (words) release = hold(event, words)
        return
      }
      isPressed = true
      release?.()
      release = undefined
      const isAgain = event.timeStamp - pressedAt < MULTIPLE_CLICK_MS
      pressedAt = event.timeStamp
      if (!isMouse) return
      if (words && !isAgain && !event.shiftKey && isOnQuote(words, event)) {
        // Moved at once, the browser would select other words instead of dragging these
        event.preventDefault()
        isHeld = true
        release = hold(event, words)
        return
      }
      const item = event.target instanceof Element && event.target.closest(`[${ITEM}]`)
      if (!item) return
      const held = readItem(item)
      const { title, text } =
        'quote' in held
          ? { title: getQuoteTitle(held.quote.source), text: held.quote.text }
          : { title: held.payload.display.title, text: held.payload.display.description }
      release = startStudyDrag(event, { title, text, load: async () => createItemOperations(held) })
    }
    const lift = () => {
      isPressed = false
      if (isHeld) window.getSelection()?.removeAllRanges()
      isHeld = false
      // A press on words already selected lets go of them after this
      setTimeout(update)
    }
    // The browser would carry the bare words: they go with who wrote them
    const drag = (event: DragEvent) => {
      const held = readQuote()
      if (!held || !(event.target instanceof Node) || !held.host.contains(event.target)) return
      event.preventDefault()
      if (!release) release = hold(event, held)
    }
    const keyDown = (event: KeyboardEvent) => onKeyDown(event)
    document.addEventListener('selectionchange', update)
    window.addEventListener('pointerdown', press, true)
    window.addEventListener('pointerup', lift, true)
    window.addEventListener('pointercancel', lift, true)
    window.addEventListener('keydown', keyDown, true)
    document.addEventListener('dragstart', drag, true)
    return () => {
      release?.()
      document.removeEventListener('selectionchange', update)
      window.removeEventListener('pointerdown', press, true)
      window.removeEventListener('pointerup', lift, true)
      window.removeEventListener('pointercancel', lift, true)
      window.removeEventListener('keydown', keyDown, true)
      document.removeEventListener('dragstart', drag, true)
    }
  }, [])

  useGrabCursor(!!quote, event => !!quote && isOnQuote(quote, event), `[${SOURCE}] *`)

  // Scrolling, or a tab made wider, moves the words without a sign the bar could wait for
  useLayoutEffect(() => {
    if (!quote) return
    let frame = 0
    const follow = () => {
      frame = requestAnimationFrame(follow)
      const bar = barRef.current
      if (!bar) return
      const place = placeAt(quote, bar.offsetWidth, bar.offsetHeight)
      bar.toggleAttribute('data-away', !place)
      if (place)
        bar.style.transform = `translate(${Math.round(place.x)}px, ${Math.round(place.y)}px)`
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [quote])

  const style = `[${ITEM}] > * { cursor: grab }`
  return (
    <>
      <style>{style}</style>
      {quote &&
        createPortal(
          <div
            ref={barRef}
            role="toolbar"
            aria-label={t('study.insertInOpen')}
            data-testid="study-quote-bar"
            className="bs-selection-bar bs-quote-bar"
            style={{
              ...webThemeVariables(theme.colors),
              fontFamily: webFontFamily(theme.fontFamily.text),
            }}
            // The words stay selected
            onPointerDown={event => event.preventDefault()}
            onMouseDown={event => event.preventDefault()}
          >
            <button type="button" onClick={insertQuote}>
              <FeatherIcon
                name={personalContentIcons.study}
                size={16}
                color={resolveUniverseColors(theme.colors, 'study').foreground}
              />
              {t('study.insertInOpen')}
              <kbd>{formatShortcut('addToStudy')}</kbd>
            </button>
          </div>,
          document.body
        )}
    </>
  )
}
