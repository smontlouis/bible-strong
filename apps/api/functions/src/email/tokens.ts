// Values of design-system/project/tokens.json that the mails use. Firebase deploys only the
// functions folder, so the file cannot be read at run time: these are copies, and
// tests/premium-mails.test.mjs fails when one drifts from the reference.

export const color = {
  light: {
    canvas: '#f4f7ff',
    surface: '#ffffff',
    ink: '#101b35',
    muted: '#58657a',
    line: 'rgba(16, 27, 53, 0.12)',
    cta: '#3f63cf',
    ctaInk: '#f9fbff',
    accentInk: '#173a8a',
    accentSoft: '#e6edff',
  },
  dark: {
    canvas: '#0e1521',
    surface: '#121b2a',
    ink: '#edf2ff',
    muted: '#abb7c9',
    line: 'rgba(170, 192, 232, 0.16)',
    cta: '#7e9cf2',
    ctaInk: '#0e1521',
    accentInk: '#b9c9fa',
    accentSoft: '#17294c',
  },
  brand: '#5983f0',
} as const

// Pulp Display, a commercial font, is not embedded in mails, and most clients would ignore it: the
// sans family falls back on Arial, as the site does until the font arrives. Literata is free.
export const font = {
  // Single quotes only: these stacks go inside style="…" attributes.
  sans: "'Pulp Display', Arial, Helvetica, sans-serif",
  serif: "Literata, Georgia, 'Times New Roman', serif",
} as const

export const radius = {
  card: '20px', // radius-xl
  panel: '14px', // radius-lg
  pill: '999px', // radius-pill
} as const
