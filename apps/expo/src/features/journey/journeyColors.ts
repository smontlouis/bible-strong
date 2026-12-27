import Color from 'color'

import type { Theme } from '~themes'

/**
 * The colour of what was read outside the app, a chapter or a day: the reading's own colour, pale
 * (ADR-0132), a little stronger on a dark card, where an unread square is close to it. Opaque, so
 * that it stays the same over an unread square and at its overlaps.
 */
export const elsewhereColor = ({ colors }: Pick<Theme, 'colors'>) => {
  const card = Color(colors.reverse)
  return card
    .mix(Color(colors.primary), card.isDark() ? 0.55 : 0.4)
    .rgb()
    .string()
}
