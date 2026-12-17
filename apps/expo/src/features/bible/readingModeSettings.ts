import type { ReadingModeMargins, ReadingModeSettings } from '~redux/modules/user'
import type { BibleReaderSettings } from './bibleReaderSettings'

/** The text sizes the reader steps through, as outside reading mode. */
export const READING_MODE_FONT_SIZE_MIN = -5
export const READING_MODE_FONT_SIZE_MAX = 5

/** Room between the text and the screen's side, by margin. */
export const READING_MODE_EDGE_MARGINS: Record<ReadingModeMargins, number> = {
  narrow: 12,
  normal: 24,
  wide: 64,
}

/** What reading mode's pages show, besides the text settings they share with the reader. */
export type ReadingPage = {
  margins: ReadingModeMargins
  /** Only the text: no Strong codes, notes, pictures, characters or cards. */
  zen: boolean
  /** The verse numbers show; in zen only if the reader asked for them. */
  verseNumbers: boolean
}

/** Reading mode's settings, every field filled from the reader's own where it has none. */
export const resolveReadingModeSettings = (
  settings: Pick<
    BibleReaderSettings,
    'fontFamily' | 'fontSizeScale' | 'lineHeight' | 'alignContent'
  >,
  stored: ReadingModeSettings | undefined
) => ({
  fontFamily: stored?.fontFamily ?? settings.fontFamily,
  fontSizeScale: stored?.fontSizeScale ?? settings.fontSizeScale,
  lineHeight: stored?.lineHeight ?? settings.lineHeight,
  alignContent: stored?.alignContent ?? settings.alignContent,
  margins: stored?.margins ?? ('normal' as const),
  zen: stored?.zen ?? false,
  zenVerseNumbers: stored?.zenVerseNumbers ?? false,
})

export type ResolvedReadingModeSettings = ReturnType<typeof resolveReadingModeSettings>

/**
 * The settings reading mode's pages read: the reader's, with reading mode's own text settings and
 * what its page shows. The theme stays the reader's.
 */
export const toReadingModeReaderSettings = (
  settings: BibleReaderSettings,
  stored: ReadingModeSettings | undefined
): BibleReaderSettings => {
  const reading = resolveReadingModeSettings(settings, stored)
  return {
    ...settings,
    fontFamily: reading.fontFamily,
    fontSizeScale: reading.fontSizeScale,
    lineHeight: reading.lineHeight,
    alignContent: reading.alignContent,
    readingPage: {
      margins: reading.margins,
      zen: reading.zen,
      verseNumbers: !reading.zen || reading.zenVerseNumbers,
    },
  }
}
