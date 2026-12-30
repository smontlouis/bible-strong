import * as FileSystem from 'expo-file-system/legacy'
import { kidsMedia } from './kidsConfig'
import { readFileName } from './kidsFormat'

/**
 * What this device keeps of the children's stories, in the application's documents, under the very
 * names of the media host: a name that holds a hash says by itself whether its file is current.
 */
const ROOT = `${FileSystem.documentDirectory ?? ''}kids/`
const FOLDERS = ['a', 'b', 'b/low', 'd', 'p', 's', 's/low', 't', 'v']
/** Pages of voices made as they were listened to: the oldest go beyond these, about 100 MB. */
const HEARD_PAGES = 400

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

const listFolder = (folder: string): Promise<string[]> =>
  FileSystem.readDirectoryAsync(`${ROOT}files/${folder}`).catch(() => [])

const voiceFolders = (language: string) => [`l/${language}`, `l/${language}/low`]

/** Every picture and sound kept, as [name, hash]. */
export const listKept = async (): Promise<[string, string][]> => {
  const languages = await listFolder('l')
  const lists = await Promise.all(
    [...FOLDERS, ...languages.flatMap(voiceFolders)].map(async folder => {
      const names = await listFolder(folder)
      return names.flatMap((file): [string, string][] => {
        const kept = readFileName(folder, file)
        return kept ? [[kept.name, kept.hash]] : []
      })
    })
  )
  return lists.flat()
}

/** The bytes the voices and the sounds take. */
export const soundBytes = async () => {
  const sizes = await Promise.all(
    ['l', 's'].map(async folder => {
      const info = await FileSystem.getInfoAsync(`${ROOT}files/${folder}`)
      return info.exists ? info.size || 0 : 0
    })
  )
  return sizes.reduce((sum, size) => sum + size, 0)
}

/** Lets the oldest of the pages heard go, once there are many. */
export const trimHeard = async () => {
  const pages = (
    await Promise.all(
      (await listFolder('l'))
        .flatMap(voiceFolders)
        .map(async folder =>
          (await listFolder(folder))
            .filter(file => /-\d+-\d+\.\w+\.mp3$/.test(file))
            .map(file => `${ROOT}files/${folder}/${file}`)
        )
    )
  ).flat()
  if (pages.length <= HEARD_PAGES) return
  const dated = await Promise.all(
    pages.map(async uri => {
      const info = await FileSystem.getInfoAsync(uri)
      return { uri, at: info.exists ? info.modificationTime : 0 }
    })
  )
  dated.sort((a, b) => a.at - b.at)
  for (const { uri } of dated.slice(0, pages.length - HEARD_PAGES))
    await FileSystem.deleteAsync(uri, { idempotent: true })
}

/** A file takes its place only whole: an interrupted download never passes for one. */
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
