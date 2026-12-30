import { Image } from 'expo-image'
import {
  Fragment,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator } from 'react-native'
import type { ColorItem } from '~common/ColorCircleGrid'
import { FeatherIcon } from '~common/ui/Icon'
import {
  isBlockingOverlayOpen,
  isEditingTarget,
  KEYBOARD_PASSTHROUGH,
} from '~features/keyboard-shortcuts/keyboardTargets'
import { formatShortcut } from '~features/keyboard-shortcuts/keymap'
import { webFontFamily } from '~helpers/webFontFamily'
import { useTheme } from '~themes/ThemeProvider'
import { webThemeVariables } from '~themes/webThemeVariables'
import { AnnotationMark } from '../AnnotationPreview'
import type { AnnotationType } from '../hooks/useAnnotationMode'
import { getStrongWordCaption } from '../StrongWordCard'
import { BAR_MARGIN, getBarLayout } from './layout'
import {
  MORE_SCREEN,
  type SelectionBarAction,
  type SelectionBarContent,
  type SelectionBarPanelControls,
} from './types'
import useBarPlacement from './useBarPlacement.web'
import './selectionBar.css'

/** The bar's own actions, or those it keeps behind one of its buttons. */
type Mode = 'main' | 'colors' | 'study'

const EASE_OUT = 'cubic-bezier(.23,1,.32,1)'
const ICON_SIZE = 17
const LONG_PRESS = 500

const wantsLessMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

type SelectionBarProps = {
  ref: RefObject<HTMLDivElement | null>
  content: SelectionBarContent
  isRequested: boolean
  /** Of two readers side by side, the one that answers the keys. */
  isActive: boolean
  /** Pressed in the other one, the bar makes it the active one before its button acts. */
  onActivate: () => void
  panel: SelectionBarPanelControls
}

/**
 * The thin bar above the first line of a selection. It takes no focus and covers one line: the
 * text stays pressed, read and written about under it. What a button hides behind a chevron takes
 * the place of the bar, whose title it becomes; « … » and the forms open the panel.
 */
export default function SelectionBar({
  ref,
  content,
  isRequested,
  isActive,
  onActivate,
  panel,
}: SelectionBarProps) {
  const { t } = useTranslation()
  const theme = useTheme()
  const rowRef = useRef<HTMLDivElement>(null)
  const readerWidth = useBarPlacement(ref, content.target, isRequested)
  const isShown = readerWidth !== null

  const [place, setPlace] = useState<{ id: string; mode: Mode }>({ id: content.id, mode: 'main' })
  if (place.id !== content.id) setPlace({ id: content.id, mode: 'main' })
  const { mode } = place

  // The word of the button pressed slides to its place in the next bar, the others come in from
  // the side the reader goes to.
  const change = useRef<{ door: Mode; direction: 1 | -1; from?: DOMRect } | null>(null)
  const goTo = (next: Mode) => {
    const door = next === 'main' ? mode : next
    const label = rowRef.current?.querySelector(`[data-door="${door}"] [data-door-label]`)
    change.current = {
      door,
      direction: next === 'main' ? -1 : 1,
      from: label?.getBoundingClientRect(),
    }
    setPlace({ id: content.id, mode: next })
  }

  useLayoutEffect(() => {
    const row = rowRef.current
    const move = change.current
    change.current = null
    if (!row) return
    row.scrollLeft = 0
    if (!move || wantsLessMotion()) return
    const door = row.querySelector(`[data-door="${move.door}"]`)
    for (const item of row.children) {
      if (item === door) continue
      item.animate(
        [
          { opacity: 0, transform: `translateX(${move.direction * 14}px)` },
          { opacity: getComputedStyle(item).opacity, transform: 'none' },
        ],
        { duration: 200, easing: EASE_OUT }
      )
    }
    const label = door?.querySelector('[data-door-label]')
    if (!label || !move.from) return
    label.animate(
      [
        { transform: `translateX(${move.from.left - label.getBoundingClientRect().left}px)` },
        { transform: 'none' },
      ],
      { duration: 240, easing: EASE_OUT }
    )
  }, [mode])

  // As wide as what it holds. On another selection it appears there at its width; under a hand it
  // goes from one width to the other.
  const fit = useEffectEvent(() => {
    const bar = ref.current
    const row = rowRef.current
    if (!bar || !row) return
    bar.style.width = `${row.offsetWidth}px`
    updateCut()
  })
  const room = (readerWidth ?? 0) - BAR_MARGIN * 2
  const updateCut = () => {
    const row = rowRef.current
    const last = row?.lastElementChild
    if (!row || !(last instanceof HTMLElement)) return
    // Where the last item ends at rest: `scrollWidth` also counts how far the items come in from
    const end = last.offsetLeft + last.offsetWidth
    row.toggleAttribute('data-cut', row.scrollLeft + row.clientWidth < end - 3)
  }
  useLayoutEffect(() => {
    const bar = ref.current
    const row = rowRef.current
    if (!isShown || !bar || !row) return
    bar.toggleAttribute('data-still', true)
    fit()
    bar.getBoundingClientRect()
    bar.toggleAttribute('data-still', false)
    if (!wantsLessMotion()) {
      bar.animate(
        [
          { opacity: 0, scale: 0.96 },
          { opacity: 1, scale: 1 },
        ],
        { duration: 150, easing: EASE_OUT }
      )
    }
    const observer = new ResizeObserver(() => fit())
    observer.observe(row)
    return () => observer.disconnect()
  }, [isShown, content.id, ref])
  // What the row holds may change without changing the row's own width, once it is cut
  useLayoutEffect(() => updateCut())

  const goBack = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== 'Escape' || mode === 'main' || event.defaultPrevented) return
    if (isEditingTarget(event.target) || isBlockingOverlayOpen()) return
    event.preventDefault()
    event.stopPropagation()
    goTo('main')
  })
  useEffect(() => {
    if (!isShown || !isActive) return
    const onKeyDown = (event: KeyboardEvent) => goBack(event)
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [isShown, isActive])

  const [tip, setTip] = useState<Tip | null>(null)
  // A button just pressed is known: no tooltip comes back until the pointer goes elsewhere, though
  // another button or the end of a panel comes under it.
  const pressedAt = useRef<{ x: number; y: number } | null>(null)
  const pointAt = (event: ReactPointerEvent) => {
    if (event.pointerType !== 'mouse') return
    const pressed = pressedAt.current
    if (pressed && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) < 6) return
    pressedAt.current = null
    showTip(event.target)
  }
  const showTip = (target: EventTarget) => {
    const button = target instanceof Element && target.closest<HTMLElement>('[data-tip]')
    if (!button) return setTip(null)
    const { left, width, top, bottom } = button.getBoundingClientRect()
    setTip({
      label: button.dataset.tip ?? '',
      shortcut: button.dataset.tipKey,
      center: left + width / 2,
      ...(top > 44 ? { bottom: window.innerHeight - top + 8 } : { top: bottom + 8 }),
    })
  }

  if (!isShown) return null

  const { colors, marks, actions, study, empty } = content
  const isCoarse = matchMedia('(pointer: coarse)').matches
  const { isCompact, hasStudyLabel } = getBarLayout({
    width: readerWidth,
    colors: colors.items.length,
    marks: marks?.items.length ?? 0,
    actions: actions.length,
    studyLabel: t('tabs.study'),
    isCoarse,
  })

  const chooseColor = (colorKey: string) => {
    if (mode === 'colors') goTo('main')
    colors.onSelect(colorKey)
  }
  const marksRow = marks && (
    <span key="marks" role="group" style={{ display: 'flex', gap: 1 }}>
      {marks.items.map(({ type, label }) => (
        <button
          key={type}
          type="button"
          className="bs-bar-mark"
          aria-label={label}
          aria-pressed={marks.active === type}
          data-tip={label}
          onClick={() => marks.onSelect(type)}
        >
          <MarkInk type={type} color={marks.color} />
        </button>
      ))}
    </span>
  )
  const colorsRow = colors.items.map((color, index) => (
    <ColorDot
      key={color.key}
      color={color}
      label={color.name || t('accessibility.colorOption', { index: index + 1 })}
      shortcut={index < 9 ? String(index + 1) : undefined}
      isSelected={colors.selected === color.key}
      onSelect={() => chooseColor(color.key)}
      onEdit={colors.onEdit && (() => colors.onEdit?.(color.key))}
    />
  ))
  const selectedColor = colors.items.find(({ key }) => key === colors.selected) ?? colors.items[0]

  let row: ReactNode
  if (empty) {
    row = (
      <>
        <span className="bs-bar-message">{empty.message}</span>
        <BarButton
          action={{
            id: 'close',
            name: 'x',
            label: t('Fermer'),
            shortcut: formatShortcut('deselect'),
            onPress: empty.onClose,
          }}
        />
      </>
    )
  } else if (mode === 'study') {
    row = (
      <>
        <DoorBack door="study" label={t('tabs.study')} onPress={() => goTo('main')}>
          {t('tabs.study')}
        </DoorBack>
        <Separator />
        {study.actions.map(action => (
          <BarButton key={action.id} action={action} />
        ))}
        {study.words && <StrongWords {...study.words} />}
      </>
    )
  } else if (mode === 'colors') {
    row = (
      <>
        <DoorBack door="colors" label={t('Retour')} onPress={() => goTo('main')} />
        <Separator />
        {marksRow}
        {marks && <Separator />}
        {colorsRow}
        <BarButton
          action={{
            id: 'add-color',
            name: 'plus',
            label: t('Ajouter une couleur'),
            onPress: colors.onAdd,
          }}
        />
      </>
    )
  } else {
    row = (
      <>
        {isCompact ? (
          <Door door="colors" label={colors.label} hasTip onPress={() => goTo('colors')}>
            <span data-door-label>
              {marks ? (
                <MarkInk type={marks.active} color={marks.color} />
              ) : (
                selectedColor && <Swatch color={selectedColor} />
              )}
            </span>
          </Door>
        ) : (
          <>
            {marksRow}
            {marks && <Separator />}
            {colorsRow}
          </>
        )}
        <Separator />
        {actions.map(action => (
          <BarButton key={action.id} action={action} />
        ))}
        <Separator />
        <Door
          door="study"
          label={t('tabs.study')}
          hasTip={!hasStudyLabel}
          onPress={() => goTo('study')}
        >
          <FeatherIcon name="book-open" size={16} color="tertiary" />
          {hasStudyLabel && <span data-door-label>{t('tabs.study')}</span>}
        </Door>
        <Separator />
        <BarButton
          hasPopup
          action={{
            id: MORE_SCREEN,
            name: 'more-horizontal',
            label: t('Plus'),
            onPress: () => panel.open(MORE_SCREEN),
          }}
        />
      </>
    )
  }

  const variables = webThemeVariables(theme.colors)
  const fontFamily = webFontFamily(theme.fontFamily.text)
  return createPortal(
    <>
      <div
        ref={ref}
        className="bs-selection-bar"
        role="toolbar"
        aria-label={content.accessibilityLabel}
        data-testid="selection-bar"
        {...{ [KEYBOARD_PASSTHROUGH]: '' }}
        style={{
          ...variables,
          fontFamily,
          ...{ '--bar-room': `${room}px` },
        }}
        // The focus and the text the reader selected by hand stay where they are
        onMouseDown={event => event.preventDefault()}
        onPointerDownCapture={onActivate}
        onPointerOver={pointAt}
        onPointerLeave={() => setTip(null)}
        onClick={event => {
          pressedAt.current = { x: event.clientX, y: event.clientY }
          setTip(null)
        }}
        onFocus={event => event.target.matches(':focus-visible') && showTip(event.target)}
        onBlur={() => setTip(null)}
      >
        <div ref={rowRef} className="bs-selection-bar-row" data-mode={mode} onScroll={updateCut}>
          {row}
        </div>
      </div>
      {tip && <BarTip tip={tip} style={{ ...variables, fontFamily }} />}
    </>,
    document.body
  )
}

type Tip = { label: string; shortcut?: string; center: number; top?: number; bottom?: number }

function BarTip({ tip, style }: { tip: Tip; style: React.CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const half = element.offsetWidth / 2
    const center = Math.max(half + 6, Math.min(tip.center, window.innerWidth - half - 6))
    element.style.left = `${Math.round(center - half)}px`
  }, [tip])
  return (
    <div
      ref={ref}
      aria-hidden
      className="bs-bar-tip"
      style={{ ...style, top: tip.top, bottom: tip.bottom }}
    >
      {tip.label}
      {tip.shortcut && <span>{tip.shortcut}</span>}
    </div>
  )
}

const Separator = () => <span aria-hidden className="bs-bar-separator" />

function BarButton({ action, hasPopup }: { action: SelectionBarAction; hasPopup?: boolean }) {
  const theme = useTheme()
  const { id, name, svgSource, tintColor, label, onPress, disabled, isActive, isBeside } = action
  return (
    <button
      type="button"
      className="bs-bar-action"
      aria-label={label}
      aria-haspopup={hasPopup ? 'dialog' : undefined}
      disabled={disabled}
      data-action={id}
      data-active={isActive ? '' : undefined}
      data-beside={isBeside ? '' : undefined}
      data-tip={label}
      data-tip-key={action.shortcut}
      // The bar has its own tooltip, with the key
      data-title=""
      onClick={onPress}
    >
      {svgSource ? (
        <Image
          source={svgSource}
          style={{ width: ICON_SIZE, height: ICON_SIZE }}
          tintColor={tintColor ?? theme.colors.primary}
          contentFit="contain"
        />
      ) : name ? (
        <FeatherIcon name={name} size={ICON_SIZE} color={tintColor ?? 'tertiary'} />
      ) : null}
    </button>
  )
}

const Chevron = ({ isBack }: { isBack?: boolean }) => {
  const theme = useTheme()
  return (
    <svg
      aria-hidden
      className="bs-bar-chevron"
      width={6}
      height={10}
      viewBox="0 0 6 10"
      fill="none"
      stroke={theme.colors.tertiary}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={isBack ? 'M5 1L1 5l4 4' : 'M1 1l4 4-4 4'} />
    </svg>
  )
}

/** A button that leads to another bar. */
function Door({
  door,
  label,
  hasTip,
  onPress,
  children,
}: {
  door: Mode
  label: string
  hasTip: boolean
  onPress: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className="bs-bar-door"
      aria-label={label}
      aria-expanded={false}
      data-door={door}
      data-tip={hasTip ? label : undefined}
      data-title=""
      onClick={onPress}
    >
      {children}
      <Chevron />
    </button>
  )
}

/** The title of the bar a door led to, and the way back. */
function DoorBack({
  door,
  label,
  onPress,
  children,
}: {
  door: Mode
  label: string
  onPress: () => void
  children?: ReactNode
}) {
  return (
    <button
      type="button"
      className="bs-bar-door"
      aria-label={label}
      aria-expanded
      data-door={door}
      data-title=""
      onClick={onPress}
    >
      <Chevron isBack />
      {children && (
        <span data-door-label style={{ marginLeft: 4 }}>
          {children}
        </span>
      )}
    </button>
  )
}

const MarkInk = ({ type, color }: { type: AnnotationType; color: string }) => (
  <span aria-hidden className="bs-bar-ink">
    <span>
      <AnnotationMark type={type} color={color} />
    </span>
    Aa
  </span>
)

const Swatch = ({ color: { hex, type } }: { color: ColorItem }) => (
  <span
    className="bs-bar-swatch"
    data-type={type ?? 'background'}
    style={
      type === 'textColor'
        ? { color: hex }
        : type === 'underline'
          ? { borderBottomColor: hex }
          : { backgroundColor: hex }
    }
  >
    {type === 'textColor' || type === 'underline' ? 'A' : null}
  </span>
)

/** A press colors the text; a long press, or the other button of the mouse, changes the color. */
function ColorDot({
  color,
  label,
  shortcut,
  isSelected,
  onSelect,
  onEdit,
}: {
  color: ColorItem
  label: string
  shortcut?: string
  isSelected: boolean
  onSelect: () => void
  onEdit?: () => void
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const wasHeld = useRef(false)
  useEffect(() => () => clearTimeout(timer.current), [])
  const hold = (event: ReactPointerEvent) => {
    wasHeld.current = false
    if (!onEdit || event.button !== 0) return
    timer.current = setTimeout(() => {
      wasHeld.current = true
      onEdit()
    }, LONG_PRESS)
  }
  const letGo = () => clearTimeout(timer.current)
  return (
    <button
      type="button"
      className="bs-bar-dot"
      aria-label={label}
      aria-pressed={isSelected}
      data-tip={label}
      data-tip-key={shortcut}
      data-title=""
      onPointerDown={hold}
      onPointerUp={letGo}
      onPointerLeave={letGo}
      onPointerCancel={letGo}
      onContextMenu={event => {
        if (!onEdit) return
        event.preventDefault()
        letGo()
        if (!wasHeld.current) onEdit()
      }}
      onClick={() => {
        if (!wasHeld.current) onSelect()
        wasHeld.current = false
      }}
    >
      <Swatch color={color} />
    </button>
  )
}

/** The Hebrew or Greek words under the selected ones. */
function StrongWords({
  result,
  message,
  onOpen,
}: NonNullable<SelectionBarContent['study']['words']>) {
  const theme = useTheme()
  if (result.status !== 'available' && result.status !== 'loading' && !message) return null
  return (
    <Fragment>
      <Separator />
      {result.status === 'loading' ? (
        <span style={{ padding: '0 8px' }}>
          <ActivityIndicator size={14} color={theme.colors.grey} />
        </span>
      ) : message ? (
        <span className="bs-bar-message">{message}</span>
      ) : result.status === 'available' ? (
        result.words.map(word => (
          <button
            key={word.key}
            type="button"
            className="bs-bar-word"
            data-tip={word.word}
            data-title=""
            onClick={() => onOpen(word)}
          >
            {!!word.original && <b>{word.original}</b>}
            {getStrongWordCaption(word)}
          </button>
        ))
      ) : null}
    </Fragment>
  )
}
