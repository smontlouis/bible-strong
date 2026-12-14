import { useId } from 'react'

/**
 * An id for an SVG definition that no other drawing on the page shares. On the Web every SVG of
 * the page shares one set of ids, and a `url(#id)` reaches the first definition in the document:
 * one inside a hidden screen draws nothing, and the badge lost its hexagon and its metal rim.
 */
export const useSvgId = (name: string) => `${name}-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
