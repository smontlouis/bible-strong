import { useAtom } from 'jotai'

import atomWithAsyncStorage from '~helpers/atomWithAsyncStorage'

import type { Volumes } from './player'

/** What a listener sets, from 0 to 1. Turned off, a sound keeps the volume it comes back to. */
export type VolumeSetting = { value: number; off: boolean }
export type VolumeSettings = Record<keyof Volumes, VolumeSetting>

/** The background can be brought a little over the level it was made for; the voice is full there. */
const BACKGROUND = 0.7

const volumesAtom = atomWithAsyncStorage<VolumeSettings>('kidsListeningVolumes', {
  voice: { value: 1, off: false },
  background: { value: BACKGROUND, off: false },
})

/** The ear hears a volume halfway when it is well under half. */
const heard = ({ value, off }: VolumeSetting, full: number) => (off ? 0 : (value / full) ** 1.6)

export const volumesOf = ({ voice, background }: VolumeSettings): Volumes => ({
  voice: heard(voice, 1),
  background: heard(background, BACKGROUND),
})

/** What a sound whose slider was brought down to nothing comes back to. */
const AGAIN = 0.5

export const toggled = ({ value, off }: VolumeSetting): VolumeSetting =>
  off || value === 0 ? { value: value || AGAIN, off: false } : { value, off: true }

export const useKidsVolumes = () => useAtom(volumesAtom)
