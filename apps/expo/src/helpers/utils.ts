import { useCallback } from 'react'
import { useWindowDimensions } from 'react-native'

import { MAX_WIDTH } from '~helpers/useDimensions'

/** `percentage` % of `size`, capped at `max` first (`true` caps at MAX_WIDTH). */
export const percentOf = (size: number, percentage: number, max?: boolean | number) => {
  const cap = max === true ? MAX_WIDTH : typeof max === 'number' ? max : Infinity
  return Math.round((percentage * Math.min(size, cap)) / 100)
}

/**
 * Percent of the window's width or height, re-read whenever the window changes size. The window
 * is not fixed for the app's life: an iPhone Duo folds and unfolds under a running app, and iPad
 * Split View and rotation resize it, so sizes taken once at launch go stale.
 */
export const useViewportPercent = () => {
  const { width, height } = useWindowDimensions()
  const wp = useCallback(
    (percentage: number, maxWidth?: boolean | number) => percentOf(width, percentage, maxWidth),
    [width]
  )
  const hp = useCallback(
    (percentage: number, maxHeight?: number) => percentOf(height, percentage, maxHeight),
    [height]
  )
  return { wp, hp }
}

export const cleanParams = () => ({
  type: undefined,
  title: undefined,
  code: undefined,
  strongType: undefined,
  phonetique: undefined,
  definition: undefined,
  translatedBy: undefined,
  content: undefined,
  version: undefined,
  verses: undefined,
})

export const removeBreakLines = (str: string = '') => str.replace(/\n/g, '')

export const maxWidth = (width: number, maxW = MAX_WIDTH) => (width > maxW ? maxW : width)
