import * as FileSystem from 'expo-file-system/legacy'

/**
 * The texts this device keeps, one file per language named by its hash
 * (`<documents>/confessions/<language>.<hash>.json`), so the section opens without a network.
 */
const directory = () => `${FileSystem.documentDirectory ?? ''}confessions/`
const FILE_PATTERN = /^([a-z]{2})\.([0-9a-f]{12})\.json$/

export type KeptConfessions = { hash: string; text: string }

const keptNames = async (language: string) => {
  const names = await FileSystem.readDirectoryAsync(directory()).catch((): string[] => [])
  return names.filter(name => FILE_PATTERN.exec(name)?.[1] === language)
}

export const readKeptConfessions = async (
  language: string
): Promise<KeptConfessions | undefined> => {
  const [name] = await keptNames(language)
  const hash = name && FILE_PATTERN.exec(name)?.[2]
  if (!name || !hash) return undefined
  try {
    return { hash, text: await FileSystem.readAsStringAsync(directory() + name) }
  } catch {
    return undefined
  }
}

/** Takes the place of the older copy once written whole. */
export const keepConfessions = async (language: string, { hash, text }: KeptConfessions) => {
  const name = `${language}.${hash}.json`
  const partial = `${directory()}${name}.partial`
  const older = (await keptNames(language)).filter(kept => kept !== name)
  await FileSystem.makeDirectoryAsync(directory(), { intermediates: true })
  await FileSystem.writeAsStringAsync(partial, text)
  await FileSystem.deleteAsync(directory() + name, { idempotent: true })
  await FileSystem.moveAsync({ from: partial, to: directory() + name })
  for (const kept of older) await FileSystem.deleteAsync(directory() + kept, { idempotent: true })
}
