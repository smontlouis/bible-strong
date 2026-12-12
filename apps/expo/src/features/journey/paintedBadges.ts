/**
 * The painted medals of « Étapes » (codex-imagegen, prompts in design/journey-badges/prompts.md on
 * the branch claude/journey-badges-art). A family and metal without a painting yet keeps the drawn
 * medal of JourneyIcons.
 */
import type { BadgeMetal, StepFamilyId } from './steps'

const PAINTED: Partial<Record<`${StepFamilyId}-${BadgeMetal}`, number>> = {
  'read-bronze': require('~assets/images/journey-badges/read-bronze.webp'),
  'read-silver': require('~assets/images/journey-badges/read-silver.webp'),
  'read-gold': require('~assets/images/journey-badges/read-gold.webp'),
  'read-crown': require('~assets/images/journey-badges/read-crown.webp'),
  'keep-gold': require('~assets/images/journey-badges/keep-gold.webp'),
  'build-gold': require('~assets/images/journey-badges/build-gold.webp'),
  'deepen-gold': require('~assets/images/journey-badges/deepen-gold.webp'),
  'meditate-gold': require('~assets/images/journey-badges/meditate-gold.webp'),
  'persevere-gold': require('~assets/images/journey-badges/persevere-gold.webp'),
  'meet-gold': require('~assets/images/journey-badges/meet-gold.webp'),
}

export const paintedBadge = (family: StepFamilyId, metal: BadgeMetal) =>
  PAINTED[`${family}-${metal}`]
