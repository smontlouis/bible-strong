import type { RootStyles } from './BibleDOMWrapper'

/** What the foot of a chapter says once its reading changed the journey (« Mon parcours »). */
export type JourneyCelebrationView = {
  title: string
  detail?: string
  /** A badge that rose in rank: the colours of its metal, drawn as a medal instead of the lamp. */
  medal?: { light: string; mid: string; dark: string }
}

type Props = RootStyles & { celebration: JourneyCelebrationView }

/**
 * A short word at the foot of the chapter, never in the text: the lamp lit for today, a day
 * caught up, a reserve earned, a badge risen in rank. It fades in once and stays still, with no button.
 */
const JourneyCelebration = ({ celebration, settings }: Props) => {
  const colors = settings.colors[settings.theme]
  return (
    <div
      role="status"
      style={{
        direction: 'ltr',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        marginTop: 40,
        padding: '4px 0',
        fontFamily: settings.fontFamily,
        textAlign: 'left',
        animation: 'bs-journey-celebration 600ms ease-out both',
        userSelect: 'none',
        WebkitUserSelect: 'none',
      }}
    >
      <style>
        {
          '@keyframes bs-journey-celebration { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }'
        }
      </style>
      {celebration.medal ? (
        <svg width={28} height={28} viewBox="0 0 28 28" aria-hidden>
          <defs>
            <linearGradient id="bs-journey-medal" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={celebration.medal.light} />
              <stop offset="0.55" stopColor={celebration.medal.mid} />
              <stop offset="1" stopColor={celebration.medal.dark} />
            </linearGradient>
          </defs>
          <circle cx={14} cy={14} r={13} fill="url(#bs-journey-medal)" />
          <circle
            cx={14}
            cy={14}
            r={9.5}
            fill={celebration.medal.light}
            stroke={celebration.medal.dark}
            strokeOpacity={0.45}
          />
        </svg>
      ) : (
        <svg width={26} height={26} viewBox="0 0 24 24" fill="none" aria-hidden>
          <path
            d="M12 2.5c1.7 2.1 2.6 3.6 2.6 4.9A2.6 2.6 0 0 1 12 10a2.6 2.6 0 0 1-2.6-2.6c0-1.3.9-2.8 2.6-4.9z"
            fill={colors.primary}
          />
          <path
            d="M4.5 13.5h15l-1.7 3.4a3 3 0 0 1-2.7 1.6H8.9a3 3 0 0 1-2.7-1.6z"
            stroke={colors.primary}
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <path
            d="M19.5 13.5l2-2M12 10.6v2.9M9 21h6"
            stroke={colors.primary}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        </svg>
      )}
      <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <strong style={{ color: colors.link, fontSize: 15, lineHeight: 1.3, fontWeight: 600 }}>
          {celebration.title}
        </strong>
        {celebration.detail && (
          <span style={{ color: colors.grey, fontSize: 13, lineHeight: 1.3 }}>
            {celebration.detail}
          </span>
        )}
      </span>
    </div>
  )
}

export default JourneyCelebration
