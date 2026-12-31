import type { TabGroup } from './tabs'

const received = new WeakSet<TabGroup>()

/**
 * Groups as another device wrote them. What follows from them here (a commentary that goes with the
 * text) is no change of this device: sent back, it would undo what the other one did meanwhile.
 */
export const markReceived = (group: TabGroup) => {
  received.add(group)
}
export const isReceived = (group: TabGroup) => received.has(group)
