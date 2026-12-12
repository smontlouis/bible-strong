/**
 * The pictures of the badges of « Étapes », painted in three depths like the cards' (ADR-0090):
 * the backdrop far behind, the light halfway, the object in front (codex-imagegen, prompts in
 * design/journey-badges/tiles/tiles-prompts.md on the branch claude/journey-badges-art). A family
 * without a painting yet shows its colours and its symbol.
 */
import type { StepFamilyId } from './steps'

export type BadgeArt = { backdrop: number; light: number; object: number }

export const BADGE_ART: Partial<Record<StepFamilyId, BadgeArt>> = {
  read: {
    backdrop: require('~assets/images/journey-badges/read-backdrop.webp'),
    light: require('~assets/images/journey-badges/read-light.webp'),
    object: require('~assets/images/journey-badges/read-object.webp'),
  },
  keep: {
    backdrop: require('~assets/images/journey-badges/keep-backdrop.webp'),
    light: require('~assets/images/journey-badges/keep-light.webp'),
    object: require('~assets/images/journey-badges/keep-object.webp'),
  },
  annotate: {
    backdrop: require('~assets/images/journey-badges/annotate-backdrop.webp'),
    light: require('~assets/images/journey-badges/annotate-light.webp'),
    object: require('~assets/images/journey-badges/annotate-object.webp'),
  },
  build: {
    backdrop: require('~assets/images/journey-badges/build-backdrop.webp'),
    light: require('~assets/images/journey-badges/build-light.webp'),
    object: require('~assets/images/journey-badges/build-object.webp'),
  },
  deepen: {
    backdrop: require('~assets/images/journey-badges/deepen-backdrop.webp'),
    light: require('~assets/images/journey-badges/deepen-light.webp'),
    object: require('~assets/images/journey-badges/deepen-object.webp'),
  },
  meditate: {
    backdrop: require('~assets/images/journey-badges/meditate-backdrop.webp'),
    light: require('~assets/images/journey-badges/meditate-light.webp'),
    object: require('~assets/images/journey-badges/meditate-object.webp'),
  },
  persevere: {
    backdrop: require('~assets/images/journey-badges/persevere-backdrop.webp'),
    light: require('~assets/images/journey-badges/persevere-light.webp'),
    object: require('~assets/images/journey-badges/persevere-object.webp'),
  },
  meet: {
    backdrop: require('~assets/images/journey-badges/meet-backdrop.webp'),
    light: require('~assets/images/journey-badges/meet-light.webp'),
    object: require('~assets/images/journey-badges/meet-object.webp'),
  },
}

/** The two colours of a family's picture while it has no painting: deep, then lit. */
export const FAMILY_COLORS: Record<StepFamilyId, [string, string]> = {
  read: ['#1E2F5C', '#E3A24A'],
  keep: ['#3E2453', '#E07E9C'],
  annotate: ['#3A2E1C', '#D9B46A'],
  build: ['#1D3A37', '#78C2A0'],
  deepen: ['#17264A', '#6EA6DC'],
  meditate: ['#552618', '#F0AE5C'],
  persevere: ['#121A33', '#EFB04A'],
  meet: ['#2B381D', '#B6C86A'],
}

/** The symbol of each family, from the Feather set; Persevere draws its lamp itself. */
export const FAMILY_GLYPHS: Record<Exclude<StepFamilyId, 'persevere'>, string> = {
  read: 'book-open',
  keep: 'bookmark',
  annotate: 'edit-3',
  build: 'feather',
  deepen: 'search',
  meditate: 'sun',
  meet: 'users',
}

export const LAMP_PATHS = [
  'M12 2.5c1.7 2.1 2.6 3.6 2.6 4.9A2.6 2.6 0 0 1 12 10a2.6 2.6 0 0 1-2.6-2.6c0-1.3.9-2.8 2.6-4.9z',
  'M4.5 13.5h15l-1.7 3.4a3 3 0 0 1-2.7 1.6H8.9a3 3 0 0 1-2.7-1.6z',
  'M19.5 13.5l2-2M12 10.6v2.9M9 21h6',
]
