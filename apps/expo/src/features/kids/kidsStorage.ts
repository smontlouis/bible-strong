import * as FileSystem from 'expo-file-system/legacy'
import { kidsMedia } from './kidsConfig'
import { readFileName } from './kidsFormat'

/**
 * What this device keeps of the children's stories, in the application's documents, under the very
 * names of the media host: a name that holds a hash says by itself whether its file is current.
 */
const ROOT = `${FileSystem.documentDirectory ?? ''}kids/`
const FOLDERS = ['a', 'b', 'b/low', 'd', 'p', 't', 'v']

export const keepsFiles = true

export const localUri = (key: string) => ROOT + key

const folderOf = (key: string) => ROOT + key.slice(0, key.lastIndexOf('/') + 1)
const made = new Set<string>()
const makeFolder = async (folder: string) => {
  if (made.has(folder)) return
  await FileSystem.makeDirectoryAsync(folder, { intermediates: true })
  made.add(folder)
}

export const readKept = async (key: string): Promise<string | undefined> => {
  try {
    return await FileSystem.readAsStringAsync(ROOT + key)
  } catch {
    return undefined
  }
}

export const writeKept = async (key: string, text: string) => {
  await makeFolder(folderOf(key))
  const partial = `${ROOT}${key}.partial`
  await FileSystem.writeAsStringAsync(partial, text)
  await FileSystem.deleteAsync(ROOT + key, { idempotent: true })
  await FileSystem.moveAsync({ from: partial, to: ROOT + key })
}

/** Removes the other files of a folder of texts; the current one may still be coming. */
export const keepOnly = async (key: string) => {
  const folder = folderOf(key)
  for (const file of await FileSystem.readDirectoryAsync(folder)) {
    if (!`${folder}${file}`.startsWith(ROOT + key))
      await FileSystem.deleteAsync(folder + file, { idempotent: true })
  }
}

/** Every picture kept, as [name, hash]. */
export const listKept = async (): Promise<[string, string][]> => {
  const lists = await Promise.all(
    FOLDERS.map(async folder => {
      const names = await FileSystem.readDirectoryAsync(`${ROOT}files/${folder}`).catch(() => [])
      return names.flatMap((file): [string, string][] => {
        const kept = readFileName(folder, file)
        return kept ? [[kept.name, kept.hash]] : []
      })
    })
  )
  return lists.flat()
}

/** A picture takes its place only whole: an interrupted download never passes for one. */
export const downloadFile = async (key: string, bytes: number) => {
  await makeFolder(folderOf(key))
  const partial = `${ROOT}${key}.partial`
  try {
    const { status } = await FileSystem.downloadAsync(kidsMedia(key), partial)
    if (status !== 200) throw new Error(`KIDS_DOWNLOAD_${status}`)
    const info = await FileSystem.getInfoAsync(partial)
    if (!info.exists || info.size !== bytes) throw new Error('KIDS_DOWNLOAD_SIZE')
    await FileSystem.moveAsync({ from: partial, to: ROOT + key })
  } catch (error) {
    await FileSystem.deleteAsync(partial, { idempotent: true })
    throw error
  }
}

export const removeFile = (key: string) => FileSystem.deleteAsync(ROOT + key, { idempotent: true })

export const removeAllFiles = async () => {
  await FileSystem.deleteAsync(`${ROOT}files/`, { idempotent: true })
  for (const folder of made) if (folder.startsWith(`${ROOT}files/`)) made.delete(folder)
}
