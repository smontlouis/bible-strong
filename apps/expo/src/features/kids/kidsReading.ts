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
  /** The words Strobi says, and the light behind their sentence. */
  said: string
  telling: string
  /** A card lying on the page, and its edge. */
  card: string
  line: string
  /** What the picture throws on the words that scroll under it, and the same fully faded. */
  shade: readonly [string, string]
}

export const PAGE_TONES = {
  cream: {
    paper: KIDS.paper,
    ink: KIDS.ink,
    soft: KIDS.soft,
    link: KIDS.orange,
    said: KIDS.orange,
    telling: 'rgba(201, 83, 31, 0.14)',
    card: KIDS.white,
    line: KIDS.line,
    shade: ['rgba(42, 26, 10, 0.26)', 'rgba(42, 26, 10, 0)'],
  },
  white: {
    paper: KIDS.white,
    ink: '#1c1712',
    soft: KIDS.soft,
    link: KIDS.orange,
    said: KIDS.orange,
    telling: 'rgba(201, 83, 31, 0.14)',
    card: KIDS.paper,
    line: KIDS.line,
    shade: ['rgba(42, 26, 10, 0.26)', 'rgba(42, 26, 10, 0)'],
  },
  night: {
    paper: '#1f1811',
    ink: '#f3e6d0',
    soft: '#b9a78f',
    link: '#ff9d66',
    said: '#ff9d66',
    telling: 'rgba(255, 157, 102, 0.2)',
    card: '#33281d',
    line: '#120d08',
    shade: ['rgba(0, 0, 0, 0.6)', 'rgba(0, 0, 0, 0)'],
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

/**
 * The picture stays while the words scroll under it. It is square: a tall phone shows nearly all
 * of it, a wide one cuts its foot.
 */
export const pictureHeight = (width: number, height: number) =>
  Math.round(Math.min(height * 0.58, Math.max(height * 0.52, width)))

type ReadingSettings = {
  size: number
  line: LineHeightName
  tone: PageToneName
  /** The hard sentences of a story are left out. */
  hideSensitive?: boolean
  /** The words stay as they are while Strobi says them. */
  plainWhenTold?: boolean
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
