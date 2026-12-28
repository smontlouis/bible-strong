/**
 * The Web keeps no copy of its own: a file never changes under its address, so the browser's cache
 * holds it for a year.
 */
export type KeptConfessions = { hash: string; text: string }

export const readKeptConfessions = async (
  _language: string
): Promise<KeptConfessions | undefined> => undefined

export const keepConfessions = async (_language: string, _file: KeptConfessions) => undefined
