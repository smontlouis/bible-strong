import { kidsMedia } from './kidsConfig'

/**
 * The Web keeps nothing of its own: a file never changes under its address, so the browser's cache
 * holds it for a year (ADR-0133).
 */
export const keepsFiles = false

export const localUri = kidsMedia

export const readKept = async (_key: string): Promise<string | undefined> => undefined

export const writeKept = async (_key: string, _text: string) => undefined

export const keepOnly = async (_key: string) => undefined

export const listKept = async (): Promise<[string, string][]> => []

export const soundBytes = async () => 0

export const trimHeard = async () => undefined

export const downloadFile = async (_key: string, _bytes: number) => undefined

export const removeFile = async (_key: string) => undefined

export const removeAllFiles = async () => undefined
