import { keyframes, styled } from 'goober'
import { convertHex } from './convertHex'
import { RootStyles } from './BibleDOMWrapper'
import { HIGHLIGHT_BACKGROUND_OPACITY, getContrastTextColor } from '../../../helpers/highlightUtils'
import { isDarkTheme, noSelect } from './utils'
import { TEXT_SELECTION_COLOR, TEXT_SELECTION_RADIUS } from './AnnotationMode/selectionUtils'

export type HighlightType = 'background' | 'textColor' | 'underline'

export interface HighlightInfo {
  hex: string
  type: HighlightType
}

const zoom = keyframes({
  '0%': {
    opacity: 0.4,
  },
  '50%': {
    opacity: 1,
  },
  '100%': {
    opacity: 0.4,
  },
})

// Resolve a color ID to its hex value and type
export const resolveHighlightInfo = (
  colorId: string,
  themeColors: Record<string, string>,
  customHighlightColors: Array<{ id: string; hex: string; type?: HighlightType }> = [],
  defaultColorTypes: Record<string, HighlightType> = {}
): HighlightInfo => {
  // Default colors (color1-color5)
  if (colorId.startsWith('color')) {
    return {
      hex: themeColors[colorId] || 'transparent',
      type: defaultColorTypes[colorId] || 'background',
    }
  }
  // Custom colors
  const customColor = customHighlightColors.find(c => c.id === colorId)
  return {
    hex: customColor?.hex || 'transparent',
    type: customColor?.type || 'background',
  }
}

// Generate styles based on highlight type
/**
 * `faded` (« Texte seul »): the highlights stay, at 30% of their strength, and the text keeps the
 * page's own colour over them, so that it comes first.
 */
const getHighlightStyles = (hex: string, type: HighlightType, theme: string, faded = false) => {
  const strength = faded ? 0.3 : 1
  switch (type) {
    case 'background': {
      const textColor = getContrastTextColor(hex, isDarkTheme(theme))

      return {
        background: convertHex(hex, HIGHLIGHT_BACKGROUND_OPACITY * strength),
        borderRadius: '4px',
        color: faded ? undefined : textColor,
      }
    }
    case 'textColor':
      return {
        background: 'transparent',
        borderRadius: '0px',
        color: hex,
      }
    case 'underline':
      // Partial background at bottom - like a real highlighter marker
      return {
        background: `linear-gradient(to top, ${convertHex(hex, 60 * strength)} 12%, transparent 12%)`,
        borderRadius: '0px',
        color: undefined,
      }
    default:
      return {
        background: 'transparent',
        borderRadius: '0px',
        color: undefined,
      }
  }
}

export const ContainerText = styled('span')<
  RootStyles & {
    isFocused?: boolean
    isTouched?: boolean
    isSelected?: boolean
    highlightedColor?: string
    isVerseToScroll?: boolean
  }
>(({
  isFocused,
  isTouched,
  isSelected,
  highlightedColor,
  isVerseToScroll,
  settings: { theme, colors, fontFamily, customHighlightColors, defaultColorTypes, readingPage },
}) => {
  let highlightStyles = {
    background: 'transparent',
    borderRadius: '0px',
    color: undefined as string | undefined,
  }

  if (highlightedColor) {
    const { hex, type } = resolveHighlightInfo(
      highlightedColor,
      colors[theme],
      customHighlightColors,
      defaultColorTypes || {}
    )
    if (hex !== 'transparent') {
      highlightStyles = getHighlightStyles(hex, type, theme, Boolean(readingPage?.zen))
    }
  }
  // A selected verse takes the background of selected words, laid over its highlight. Being an
  // image, the selection layer shows at once instead of following the background transition.
  const selectionLayer = `linear-gradient(${TEXT_SELECTION_COLOR}, ${TEXT_SELECTION_COLOR})`
  return {
    fontFamily,
    transition: 'background 0.3s ease, color 0.3s ease',
    background: isSelected
      ? `${selectionLayer}, ${highlightStyles.background}`
      : highlightStyles.background,
    borderRadius: isSelected ? TEXT_SELECTION_RADIUS : highlightStyles.borderRadius,
    color: highlightStyles.color,
    padding: '4px',
    WebkitBoxDecorationBreak: 'clone',
    ...noSelect,
    ...(isVerseToScroll
      ? {
          animation: `0.5s ease 0s 3 normal none running ${zoom}`,
        }
      : {}),
    ...(isFocused === false
      ? {
          opacity: 0.55,
        }
      : {}),
  }
})
