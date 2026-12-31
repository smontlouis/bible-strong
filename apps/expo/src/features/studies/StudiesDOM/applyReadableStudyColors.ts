import {
  readableStudyHighlight,
  readableStudyTextColor,
  type StudyColorGround,
} from './readableStudyColors'

// The stored colors stay in the inline `color` and `background-color` styles that Quill reads
// and saves. What a dark theme shows instead goes in these custom properties, which Quill does
// not read, and the editor's stylesheet lets them win (see `studyColorSchemeCss`).
export const STUDY_TEXT_COLOR_PROPERTY = '--study-readable-color'
export const STUDY_HIGHLIGHT_PROPERTY = '--study-readable-background'

// Block embeds keep their own colors (a dark theme turns them over as a whole, see
// `studyColorSchemeCss`): what the reader colored inside one is left as stored.
const BLOCK_EMBED_SELECTOR = '.block-verse, .block-strong, .block-entity'
// Inline embeds (verse, Strong and entity links) take the theme's link color on a dark theme.
const INLINE_EMBED_SELECTOR = '.inline-verse, .inline-strong, .inline-entity, .inline-source'

function setProperty(element: HTMLElement, name: string, value: string | null): void {
  const current = element.style.getPropertyValue(name)
  if (value) {
    if (current !== value) element.style.setProperty(name, value)
  } else if (current) {
    element.style.removeProperty(name)
  }
}

function inlineHighlightOf(element: HTMLElement, root: HTMLElement): HTMLElement | null {
  let node: HTMLElement | null = element
  while (node && node !== root) {
    if (node.style?.backgroundColor) return node
    node = node.parentElement
  }
  return null
}

/**
 * Shows readable stand-ins for the reader's font and highlight colors inside `root`, or, with
 * no ground (a light theme), clears them so the stored colors show as picked.
 */
export function applyReadableStudyColors(root: HTMLElement, ground: StudyColorGround | null): void {
  const colored = root.querySelectorAll<HTMLElement>('[style]')
  const highlights = new Map<HTMLElement, string | null>()

  colored.forEach(element => {
    const background = element.style.backgroundColor
    const shown =
      ground && background && !element.closest(BLOCK_EMBED_SELECTOR)
        ? readableStudyHighlight(background, ground)
        : null
    highlights.set(element, shown)
    setProperty(element, STUDY_HIGHLIGHT_PROPERTY, shown)
  })

  // Inline embeds show the theme's link color, which reads on the page but may not on a
  // highlight: they are checked like a font color.
  const inlineEmbeds = root.querySelectorAll<HTMLElement>(INLINE_EMBED_SELECTOR)
  new Set([...colored, ...inlineEmbeds]).forEach(element => {
    const color =
      element.style.color || (element.matches(INLINE_EMBED_SELECTOR) ? ground?.link : '')
    let shown: string | null = null
    if (ground && color && !element.closest(BLOCK_EMBED_SELECTOR)) {
      const highlight = inlineHighlightOf(element, root)
      const highlightShown = highlight
        ? (highlights.get(highlight) ?? highlight.style.backgroundColor)
        : null
      shown = readableStudyTextColor(color, ground, highlightShown)
    }
    setProperty(element, STUDY_TEXT_COLOR_PROPERTY, shown)
  })
}

/**
 * The editor's color rules for a dark theme, scoped to the `study-dark` class. On screen only:
 * paper is white, and takes the stored colors and the embeds' own.
 */
export const studyColorSchemeCss = `
  @media screen {
    #editor.study-dark .ql-editor [style*="${STUDY_TEXT_COLOR_PROPERTY}"] {
      color: var(${STUDY_TEXT_COLOR_PROPERTY}) !important;
    }
    #editor.study-dark .ql-editor [style*="${STUDY_HIGHLIGHT_PROPERTY}"] {
      background-color: var(${STUDY_HIGHLIGHT_PROPERTY}) !important;
    }
    #editor.study-dark :is(${BLOCK_EMBED_SELECTOR}) {
      filter: invert(1) hue-rotate(180deg);
    }
    #editor.study-dark .ql-editor :is(${INLINE_EMBED_SELECTOR}) {
      color: var(--study-link-color);
    }
    #editor.study-dark .ql-editor.ql-blank::before {
      color: var(--study-muted-color);
    }
    #editor.study-dark .ql-editor a {
      color: var(--study-link-color);
    }
    #editor.study-dark .ql-editor blockquote {
      border-left-color: var(--study-border-color);
    }
    #editor.study-dark .ql-editor code,
    #editor.study-dark .ql-editor pre {
      background-color: var(--study-code-background);
    }
    #editor.study-dark .ql-editor hr {
      color: var(--study-muted-color);
    }
  }
`
