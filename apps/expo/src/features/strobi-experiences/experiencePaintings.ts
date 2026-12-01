import type { ImageSource } from 'expo-image'
import type { StrobiExperienceId } from './experiences'

/**
 * Each experience's flat illustration (`~assets/images/strobi-experiences/README.md`): square, cropped
 * by its card, the faces in its upper part.
 */
export const EXPERIENCE_PAINTINGS: Record<StrobiExperienceId, ImageSource> = {
  'lectio-divina': require('~assets/images/strobi-experiences/lectio-divina.webp'),
  'pray-passage': require('~assets/images/strobi-experiences/pray-passage.webp'),
  encouragement: require('~assets/images/strobi-experiences/encouragement.webp'),
  'compare-translations': require('~assets/images/strobi-experiences/compare-translations.webp'),
  'debated-point': require('~assets/images/strobi-experiences/debated-point.webp'),
  'prepare-sermon': require('~assets/images/strobi-experiences/prepare-sermon.webp'),
  'lead-group': require('~assets/images/strobi-experiences/lead-group.webp'),
  'tell-children': require('~assets/images/strobi-experiences/tell-children.webp'),
}

/** Keeps the faces of the illustrations in view when a card crops them. */
export const PAINTING_POSITION = { left: '50%', top: '22%' } as const
