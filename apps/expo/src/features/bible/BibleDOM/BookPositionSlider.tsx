import type { SyntheticEvent } from 'react'
import type { RootStyles } from './BibleDOMWrapper'
import type { BookGeometry } from './bookPages'

/**
 * Reading mode, as in Books: a thin slider under the pages, shown with the reading controls, to go
 * to any page of the chapter. Hebrew's slider runs from right to left, as its pages.
 */
export default function BookPositionSlider({
  settings,
  geometry,
  spread,
  spreadCount,
  shown,
  bottom,
  rightToLeft = false,
  label,
  onChange,
}: RootStyles & {
  geometry: BookGeometry
  spread: number
  spreadCount: number
  shown: boolean
  /** From the page's bottom edge: over the floating audio player, when it shows. */
  bottom: number
  rightToLeft?: boolean
  label: string
  onChange: (spread: number) => void
}) {
  if (spreadCount < 2) return null
  const { colors, theme } = settings
  const width = Math.min(360, geometry.pages * geometry.columnWidth * 0.6)
  // The pages under it neither turn nor call the controls.
  const keep = (event: SyntheticEvent) => event.stopPropagation()
  return (
    <div
      onPointerDown={keep}
      onTouchStart={keep}
      onMouseDown={keep}
      onClick={keep}
      style={{
        position: 'absolute',
        left: '50%',
        bottom,
        width,
        transform: 'translateX(-50%)',
        padding: '6px 14px',
        borderRadius: 999,
        background: colors[theme].reverse,
        boxShadow: '0 1px 6px rgba(0,0,0,0.12)',
        opacity: shown ? 1 : 0,
        pointerEvents: shown ? 'auto' : 'none',
        transition: 'opacity 150ms ease',
        zIndex: 5,
        direction: rightToLeft ? 'rtl' : 'ltr',
        display: 'flex',
      }}
    >
      <input
        type="range"
        min={0}
        max={spreadCount - 1}
        step={1}
        value={spread}
        aria-label={label}
        aria-valuetext={`${spread + 1} / ${spreadCount}`}
        onChange={event => onChange(Number(event.target.value))}
        style={{ width: '100%', margin: 0, accentColor: colors[theme].primary }}
      />
    </div>
  )
}
