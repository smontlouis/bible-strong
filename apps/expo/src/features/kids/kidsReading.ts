import { useAtom } from 'jotai/react'
import { createContext } from 'react'
import atomWithAsyncStorage from '~helpers/atomWithAsyncStorage'
import { KIDS } from './kidsTheme'

/** The colours of a story's page. */
export type PageTone = {
  paper: string
  ink: string
  soft: string
  link: string
  /** A card lying on the page, and its edge. */
  card: string
  line: string
}

export const PAGE_TONES = {
  cream: {
    paper: KIDS.paper,
    ink: KIDS.ink,
    soft: KIDS.soft,
    link: KIDS.orange,
    card: KIDS.white,
    line: KIDS.line,
  },
  white: {
    paper: KIDS.white,
    ink: '#1c1712',
    soft: KIDS.soft,
    link: KIDS.orange,
    card: KIDS.paper,
    line: KIDS.line,
  },
  night: {
    paper: '#1f1811',
    ink: '#f3e6d0',
    soft: '#b9a78f',
    link: '#ff9d66',
    card: '#33281d',
    line: '#120d08',
  },
} as const satisfies Record<string, PageTone>
export type PageToneName = keyof typeof PAGE_TONES
export const PAGE_TONE_NAMES = ['cream', 'white', 'night'] as const satisfies PageToneName[]

/** What the words of a page are written in: the section's own ink out of a story. */
export const PageToneContext = createContext<PageTone>(PAGE_TONES.cream)

/** The letters' size, as a share of the page's usual one. */
export const TEXT_SCALES = [0.85, 1, 1.2, 1.4, 1.65]
export const LINE_HEIGHTS = { tight: 1.35, normal: 1.55, airy: 1.85 } as const
export type LineHeightName = keyof typeof LINE_HEIGHTS
export const LINE_HEIGHT_NAMES = ['tight', 'normal', 'airy'] as const satisfies LineHeightName[]

type ReadingSettings = {
  size: number
  line: LineHeightName
  tone: PageToneName
  /** The hard sentences of a story are left out. */
  hideSensitive?: boolean
}

/** How the reader likes the stories' pages, on this device. */
const readingAtom = atomWithAsyncStorage<ReadingSettings>('kidsReading', {
  size: 1,
  line: 'normal',
  tone: 'cream',
})

export function useKidsReading() {
  const [settings, setSettings] = useAtom(readingAtom)
  return {
    settings,
    change: (change: Partial<ReadingSettings>) =>
      setSettings(current => ({ ...current, ...change })),
    scale: TEXT_SCALES[settings.size] ?? 1,
    line: LINE_HEIGHTS[settings.line] ?? LINE_HEIGHTS.normal,
    tone: PAGE_TONES[settings.tone] ?? PAGE_TONES.cream,
  }
}
