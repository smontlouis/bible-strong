import { existsSync } from 'node:fs'
import path from 'node:path'
import { HELP_CARDS, HELP_FAMILY_IDS } from '@bible-strong/help-guide'
import { HELP_CARD_DEMOS, HELP_CARD_PATHS, HELP_FAMILY_STYLE } from '../helpGuideApp'

const APP = path.join(__dirname, '../../../../app')
const GROUPS = ['', '(library)', '(explore)', 'journey/(tabs)']

/** The route file of a path, in the groups the address does not show. */
const routeExists = (route: string) => {
  const name = route.replace(/^\//, '')
  const names = [name, name.replace(/^journey\//, 'journey/(tabs)/')]
  return names.some(one =>
    GROUPS.some(group =>
      [`${one}.tsx`, `${one}/index.tsx`].some(file => existsSync(path.join(APP, group, file)))
    )
  )
}

describe('the guide in the app', () => {
  it('opens pages that exist', () => {
    const missing = Object.values(HELP_CARD_PATHS).filter(route => !routeExists(route))
    expect(missing).toEqual([])
  })

  it('draws the gestures of every card that announces some, and of no other', () => {
    const drawn = HELP_CARDS.filter(card => card.drawing).map(card => card.id)
    expect(Object.keys(HELP_CARD_DEMOS).sort()).toEqual([...drawn].sort())
  })

  it('gives every family its icon', () => {
    expect(Object.keys(HELP_FAMILY_STYLE).sort()).toEqual([...HELP_FAMILY_IDS].sort())
  })
})
