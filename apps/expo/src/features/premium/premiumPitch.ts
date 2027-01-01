/** What Premium says of itself to a reader who came for one thing: a title and a line under it. */
type Pitch = 'kids' | 'assistant' | 'commentary'

/** The doors to the offer (`door` or `from` of the link) that have words of their own. */
const DOORS: Record<string, Pitch> = {
  kids_listen: 'kids',
  commentary_translation: 'commentary',
  assistant_limit: 'assistant',
  assistant_composer: 'assistant',
  assistant_launcher: 'assistant',
}

/** The i18n keys of the head of the offer, for the door the reader came through. */
export const premiumPitch = (door?: string) => {
  const pitch = door && Object.hasOwn(DOORS, door) ? DOORS[door] : undefined
  return pitch
    ? { title: `premiumPlan.door.${pitch}.title`, pitch: `premiumPlan.door.${pitch}.pitch` }
    : { title: 'premiumPlan.headline', pitch: 'premiumPlan.pitch' }
}
