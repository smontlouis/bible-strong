import type { ConfessionsContent } from '../types'

/** The Web carries none of the texts: its common file is close to the host's limit of 25 MiB. */
export const CONFESSIONS_BUNDLED = false

export const loadBundledConfessions = (): ConfessionsContent | null => null
