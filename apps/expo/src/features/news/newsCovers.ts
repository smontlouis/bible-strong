import type { ImageSource } from 'expo-image'

// Illustrations bundled with the app that a message can name in its `cover` header
// (`cover: lecture`). A name added here reaches readers with the next update: publish the
// message that uses it after that. `yarn changelog:publish` refuses a name missing here.
const NEWS_COVERS: Record<string, ImageSource> = {
  lecture: require('~assets/images/home/explore/meditations.webp'),
  timeline: require('~assets/images/home/explore/timeline.webp'),
  'bible-project': require('~assets/images/home/explore/bible-project.webp'),
  cours: require('~assets/images/home/explore/courses-videos.webp'),
  'lectio-divina': require('~assets/images/strobi-experiences/lectio-divina.webp'),
  priere: require('~assets/images/strobi-experiences/pray-passage.webp'),
  encouragement: require('~assets/images/strobi-experiences/encouragement.webp'),
  traductions: require('~assets/images/strobi-experiences/compare-translations.webp'),
  debat: require('~assets/images/strobi-experiences/debated-point.webp'),
  predication: require('~assets/images/strobi-experiences/prepare-sermon.webp'),
  groupe: require('~assets/images/strobi-experiences/lead-group.webp'),
  enfants: require('~assets/images/strobi-experiences/tell-children.webp'),
}

/** What to draw for a message's cover: a bundled illustration or a picture on the web. */
export const newsCoverSource = (cover?: string): ImageSource | undefined => {
  if (!cover) return undefined
  if (cover.startsWith('https://')) return { uri: cover }
  return NEWS_COVERS[cover]
}
