import type { FontSource } from 'expo-font'

/**
 * The section has its own painted world, the same by day and by night: warm paper, wood and gold,
 * with rounded letters for the titles and Andika, drawn for children who learn to read.
 */
export const KIDS = {
  ink: '#2c2016',
  soft: '#6f5f50',
  paper: '#fffaf0',
  cream: '#fdf0d8',
  line: '#ead9bb',
  orange: '#c9531f',
  rust: '#a8401a',
  blue: '#2f6f7e',
  gold: '#ffc93c',
  goldEdge: '#e09a12',
  goldInk: '#5b3600',
  wood: '#8a5029',
  woodDark: '#6d3c1c',
  woodText: '#fff3dc',
  white: '#ffffff',
} as const

/** The age a story starts at, told by a colour the reader learns to spot. */
export const AGE_COLORS: Record<number, { background: string; color: string }> = {
  4: { background: '#d6edb8', color: '#2f5410' },
  6: { background: '#ffe08a', color: '#6a4300' },
  8: { background: '#c9e4f3', color: '#17486a' },
}

export const KIDS_FONTS = {
  title: 'Kids-Title',
  heavy: 'Kids-Heavy',
  text: 'Kids-Text',
  bold: 'Kids-TextBold',
} as const

/** With the app, so the section keeps its letters without a network. */
export const KIDS_FONT_FILES: Record<string, FontSource> = {
  [KIDS_FONTS.title]: require('~assets/fonts/kids/Grandstander-Bold.ttf'),
  [KIDS_FONTS.heavy]: require('~assets/fonts/kids/Grandstander-ExtraBold.ttf'),
  [KIDS_FONTS.text]: require('~assets/fonts/kids/Andika-Regular.ttf'),
  [KIDS_FONTS.bold]: require('~assets/fonts/kids/Andika-Bold.ttf'),
}

export const cardShadow = '0px 2px 8px rgba(58, 35, 11, 0.2)'
