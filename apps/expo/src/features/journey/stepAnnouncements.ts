/**
 * The steps reached that wait to be announced at the top of the screen, as a console announces an
 * achievement: one at a time, three at most in a row, the third saying how many more there were.
 */
import { atom, getDefaultStore } from 'jotai/vanilla'

import { strobiCheerAtom } from '~features/study-assistant/strobiCheer'

import type { LampNews } from './lampNews'
import type { StepFamilyId } from './steps'

/** A step reached: its family and the index of its level, 0 for Bronze I to 8 for Or III. */
export type ReachedStep = { family: StepFamilyId; level: number }

export type StepAnnouncement = ReachedStep & {
  id: number
  /** How many more steps were reached than are announced, said on the last announcement. */
  more: number
}

/** At most this many announcements follow each other; the last one counts the rest. */
export const MAX_STEP_ANNOUNCEMENTS = 3

export const stepAnnouncementsAtom = atom<StepAnnouncement[]>([])

let nextId = 1

/** The queue once `steps` join it: never longer than three, the third counting what it leaves out. */
export const queueSteps = (
  queue: StepAnnouncement[],
  steps: ReachedStep[],
  id: () => number = () => nextId++
): StepAnnouncement[] => {
  const all = [...queue, ...steps.map(step => ({ ...step, id: id(), more: 0 }))]
  if (all.length <= MAX_STEP_ANNOUNCEMENTS) return all
  const kept = all.slice(0, MAX_STEP_ANNOUNCEMENTS)
  const left = all.slice(MAX_STEP_ANNOUNCEMENTS).reduce((sum, item) => sum + 1 + item.more, 0)
  const last = kept[MAX_STEP_ANNOUNCEMENTS - 1]
  return [...kept.slice(0, -1), { ...last, more: last.more + left }]
}

/** Announces steps just reached. */
export const announceSteps = (steps: ReachedStep[]) => {
  if (steps.length === 0) return
  const store = getDefaultStore()
  store.set(stepAnnouncementsAtom, queueSteps(store.get(stepAnnouncementsAtom), steps))
}

/** Takes an announcement off the queue once it has gone, which brings in the next one. */
export const dismissStepAnnouncement = (id: number) => {
  const store = getDefaultStore()
  store.set(
    stepAnnouncementsAtom,
    store.get(stepAnnouncementsAtom).filter(item => item.id !== id)
  )
}

/** Strobi hops when an announcement comes in, if its bubble is on the screen. */
export const cheerStrobi = () => getDefaultStore().set(strobiCheerAtom, Date.now())

/** What the lamp has to say at the top of the screen, before any step: one at a time. */
export type LampAnnouncement = { id: number; news: LampNews }

export const lampAnnouncementsAtom = atom<LampAnnouncement[]>([])

/** At most this many words of the lamp wait in line; older ones give way to the newest. */
const MAX_LAMP_ANNOUNCEMENTS = 2

/** Announces what the lamp just did: the day held, a day caught up, a reserve earned or used. */
export const announceLamp = (news: LampNews[]) => {
  if (news.length === 0) return
  const store = getDefaultStore()
  const queue = [
    ...store.get(lampAnnouncementsAtom),
    ...news.map(item => ({ id: nextId++, news: item })),
  ]
  store.set(lampAnnouncementsAtom, queue.slice(-MAX_LAMP_ANNOUNCEMENTS))
}

export const dismissLampAnnouncement = (id: number) => {
  const store = getDefaultStore()
  store.set(
    lampAnnouncementsAtom,
    store.get(lampAnnouncementsAtom).filter(item => item.id !== id)
  )
}
