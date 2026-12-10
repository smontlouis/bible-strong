import generateUUID from '~helpers/generateUUID'
import { getDefaultData, type TabItem } from '~state/tabs'

/**
 * A tool's own page, the one it shows before anything is chosen in it: the lexicon's word list,
 * the timeline from its start, the plans catalog… Bible and Comparison have none: they open on
 * a passage, which their scope already picks.
 */
export type ToolLanding =
  | { kind: 'tab'; type: Extract<TabItem['type'], LandingTabType>; titleKey: string }
  | { kind: 'route'; pathname: '/plans' | '/commentary-library'; titleKey: string }

type LandingTabType = 'notes' | 'study' | 'strong' | 'dictionary' | 'nave' | 'timeline'

const landings: Partial<Record<TabItem['type'], ToolLanding>> = {
  notes: { kind: 'tab', type: 'notes', titleKey: 'tabs.notes' },
  study: { kind: 'tab', type: 'study', titleKey: 'Études' },
  strong: { kind: 'tab', type: 'strong', titleKey: 'Lexique' },
  dictionary: { kind: 'tab', type: 'dictionary', titleKey: 'Dictionnaire' },
  nave: { kind: 'tab', type: 'nave', titleKey: 'Bible Thématique Nave' },
  timeline: { kind: 'tab', type: 'timeline', titleKey: 'Chronologie de la Bible' },
  // Plans and commentaries list their catalog on a page of their own, outside the tabs.
  plan: { kind: 'route', pathname: '/plans', titleKey: 'Plans & Méditations' },
  commentary: { kind: 'route', pathname: '/commentary-library', titleKey: 'Commentaires' },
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
