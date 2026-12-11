import generateUUID from '~helpers/generateUUID'
import { getDefaultData, type TabItem } from '~state/tabs'

/**
 * A tool's own page, the one it shows before anything is chosen in it: the lexicon's word list,
 * the timeline from its start, the plans catalog… Bible and Comparison have none: they open on
 * a passage, which their scope already picks. `titleKey` names the tool as its New tab card does.
 */
export type ToolLanding =
  | { kind: 'tab'; type: Extract<TabItem['type'], LandingTabType>; titleKey: string }
  | { kind: 'route'; pathname: '/plans' | '/commentary-library'; titleKey: string }

type LandingTabType = 'notes' | 'study' | 'strong' | 'dictionary' | 'nave' | 'timeline'

const landings: Partial<Record<TabItem['type'], ToolLanding>> = {
  notes: { kind: 'tab', type: 'notes', titleKey: 'tabs.notes' },
  study: { kind: 'tab', type: 'study', titleKey: 'Études' },
  strong: { kind: 'tab', type: 'strong', titleKey: 'tabs.strong' },
  dictionary: { kind: 'tab', type: 'dictionary', titleKey: 'tabs.dictionary' },
  nave: { kind: 'tab', type: 'nave', titleKey: 'tabs.nave' },
  timeline: { kind: 'tab', type: 'timeline', titleKey: 'tabs.timeline' },
  // Plans and commentaries list their catalog on a page of their own, outside the tabs.
  plan: { kind: 'route', pathname: '/plans', titleKey: 'commandPalette.plansLanding' },
  commentary: { kind: 'route', pathname: '/commentary-library', titleKey: 'tabs.commentary' },
}

export function getToolLanding(type?: string): ToolLanding | undefined {
  return type ? landings[type as TabItem['type']] : undefined
}

/** The tab a landing opens in: the tool with nothing chosen yet. */
export function createLandingTab(landing: Extract<ToolLanding, { kind: 'tab' }>): TabItem {
  return {
    id: generateUUID(),
    type: landing.type,
    isRemovable: true,
    title: '',
    ...getDefaultData(landing.type),
  } as TabItem
}
