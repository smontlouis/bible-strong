import { styled } from 'goober'
import type { ReactNode } from 'react'
import { radii } from '~common/ui/surfaces'
import StrobiAvatar from '~features/study-assistant/StrobiAvatar'
import ChevronRightIcon from './ChevronRightIcon'
import { INTERFACE_FONT } from './interfaceFont'

// Every tap target answers the finger the same way.
const Door = styled('button')({
  appearance: 'none',
  display: 'inline-flex',
  minHeight: '44px',
  margin: 0,
  padding: 0,
  border: 0,
  background: 'none',
  fontFamily: INTERFACE_FONT,
  fontSize: '15px',
  fontWeight: 600,
  cursor: 'pointer',
  WebkitTapHighlightColor: 'transparent',
  transition: 'opacity 180ms ease-out',
  '&:active': { opacity: 0.55 },
})

type DoorProps = {
  children: ReactNode
  color: string
  onClick: () => void
}

/** A quiet door at the head of a chapter: Strobi's still head, a word and a chevron, no ground. */
export function StrobiLink({
  children,
  accessibilityLabel,
  color,
  onClick,
}: DoorProps & {
  /** Names the door in full, its word alone being vague. */
  accessibilityLabel?: string
}) {
  return (
    <Door
      type="button"
      aria-label={accessibilityLabel}
      onClick={onClick}
      style={{ alignItems: 'center', gap: 8, color }}
    >
      {/* It looks up to the left, at the chapter it introduces */}
      <StrobiAvatar animation="idle" size={24} face="neutral" lookAt={[-0.9, 0.8]} still />
      {children}
      <ChevronRightIcon aria-hidden width={16} height={16} />
    </Door>
  )
}

/** A door Strobi offers in its own words: its still head, happy, beside what it says. */
export function StrobiBubble({
  children,
  color,
  background,
  onClick,
}: DoorProps & {
  /** A ground that stands out from where the bubble sits. */
  background: string
}) {
  return (
    <Door type="button" onClick={onClick} style={{ alignItems: 'flex-end', gap: 10, color }}>
      <StrobiAvatar animation="idle" size={44} face="happy" lookAt={[0.35, 0]} still />
      <span
        style={{
          padding: '11px 16px 12px',
          // The corner beside Strobi is the bubble's tail
          borderRadius: `${radii.card}px ${radii.card}px ${radii.card}px ${radii.mark}px`,
          background,
          lineHeight: '21px',
          textAlign: 'left',
        }}
      >
        {children}
      </span>
    </Door>
  )
}
