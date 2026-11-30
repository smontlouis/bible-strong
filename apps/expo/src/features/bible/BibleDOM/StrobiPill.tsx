import { styled } from 'goober'
import StrobiAvatar from '~features/study-assistant/StrobiAvatar'
import { INTERFACE_FONT } from './interfaceFont'

// Every tap target answers the finger the same way.
const Pill = styled('button')({
  appearance: 'none',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '8px',
  margin: 0,
  padding: '5px 14px 5px 6px',
  border: 0,
  borderRadius: '999px',
  fontFamily: INTERFACE_FONT,
  fontSize: '15px',
  fontWeight: 600,
  cursor: 'pointer',
  WebkitTapHighlightColor: 'transparent',
  transition: 'opacity 180ms ease-out',
  '&:active': { opacity: 0.55 },
})

/**
 * A door to something Strobi wrote, in the Bible text: its still head with a face of its own,
 * then one word, in a pill. `background` is a ground that stands out from where it sits;
 * `accessibilityLabel` names the door in full, the word alone being vague.
 */
export default function StrobiPill({
  label,
  accessibilityLabel,
  face,
  lookAt,
  background,
  color,
  onClick,
}: {
  label: string
  accessibilityLabel?: string
  face: string
  lookAt?: readonly [number, number]
  background: string
  color: string
  onClick: () => void
}) {
  return (
    <Pill
      type="button"
      aria-label={accessibilityLabel}
      onClick={onClick}
      style={{ background, color }}
    >
      <StrobiAvatar animation="idle" size={28} face={face} lookAt={lookAt ?? null} still />
      {label}
    </Pill>
  )
}
