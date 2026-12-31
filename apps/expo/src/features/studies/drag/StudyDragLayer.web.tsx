import { useAtomValue } from 'jotai/react'
import { createPortal } from 'react-dom'
import { floatingShadow, radii } from '~common/ui/surfaces'
import { webFontFamily } from '~helpers/webFontFamily'
import { useTheme } from '~themes/ThemeProvider'
import { DRAG_END_MS, studyDragAtom } from './studyDrag.web'

const PREVIEW_WIDTH = 260
/** Its title and two lines of text. */
const PREVIEW_HEIGHT = 72
const EASE_OUT = 'cubic-bezier(.23,1,.32,1)'

/** What is held on its way to a Study, the Studies that can take it and the line where it lands. */
export default function StudyDragLayer() {
  const drag = useAtomValue(studyDragAtom)
  const theme = useTheme()
  if (!drag) return null
  const { x, y, line, frames, end, title, text } = drag
  const isDropped = end === 'dropped' && !!line
  // Beside the pointer, on the side where there is room
  const beside = {
    x: Math.min(x + 14, window.innerWidth - PREVIEW_WIDTH - 8),
    y: y + 12 + PREVIEW_HEIGHT > window.innerHeight ? y - PREVIEW_HEIGHT : y + 12,
  }
  const place = isDropped ? { x: line.left, y: line.top } : beside
  return createPortal(
    <div aria-hidden style={{ position: 'fixed', inset: 0, zIndex: 3000, pointerEvents: 'none' }}>
      <style>{`@keyframes bs-study-drag { from { opacity: 0; scale: .94 } }`}</style>
      {frames.map(({ frame, isPointed }, index) => (
        <div
          key={index}
          style={{
            position: 'fixed',
            ...frame,
            boxSizing: 'border-box',
            borderRadius: radii.control,
            border: `2px solid ${theme.colors.primary}`,
            opacity: isPointed ? 1 : 0.35,
            transition: 'opacity 150ms ease',
          }}
        />
      ))}
      {line && !end && (
        <div
          data-testid="study-drop-line"
          style={{
            position: 'fixed',
            left: 0,
            top: 0,
            width: line.width,
            height: 3,
            borderRadius: 3,
            background: theme.colors.primary,
            transform: `translate(${line.left}px, ${line.top - 1.5}px)`,
            transition: `transform 110ms ${EASE_OUT}`,
            animation: 'bs-study-drag 120ms ease-out',
          }}
        />
      )}
      <div
        data-testid="study-drag-preview"
        style={{
          position: 'fixed',
          left: 0,
          top: 0,
          boxSizing: 'border-box',
          maxWidth: PREVIEW_WIDTH,
          padding: '8px 12px',
          borderRadius: radii.control,
          background: theme.colors.surfaceRaised,
          color: theme.colors.default,
          fontFamily: webFontFamily(theme.fontFamily.text),
          ...floatingShadow,
          transform: `translate(${place.x}px, ${place.y}px)`,
          transformOrigin: '0 0',
          animation: 'bs-study-drag 140ms ease-out',
          ...(end && {
            opacity: 0,
            scale: '.96',
            transition: `transform ${DRAG_END_MS}ms ${EASE_OUT}, opacity ${DRAG_END_MS}ms ease, scale ${DRAG_END_MS}ms ease`,
          }),
        }}
      >
        <div style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' }}>{title}</div>
        {text && (
          <div
            style={{
              fontSize: 12,
              lineHeight: '16px',
              color: theme.colors.tertiary,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {text}
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}
