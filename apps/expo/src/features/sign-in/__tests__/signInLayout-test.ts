import { SCENE_INSET, signInLayout } from '../signInLayout'

const phone = { width: 390, height: 844, top: 47, bottom: 34 }

describe('signInLayout', () => {
  it('puts the scene above the form on a phone and leaves the form its room', () => {
    const layout = signInLayout({ ...phone, step: 'welcome' })

    expect(layout.split).toBe(false)
    expect(layout.sceneWidth).toBe(390)
    expect(layout.sceneHeight).toBeLessThanOrEqual(430)
    // Three ways in, the texts and the bottom room.
    expect(phone.height - layout.sceneHeight).toBeGreaterThanOrEqual(266 + 3 * 62 + 34 - 1)
  })

  it.each([
    ['an iPad held flat', { width: 1180, height: 820 }],
    ['an iPhone Duo opened flat', { width: 951, height: 669, right: 84 }],
    ['a computer', { width: 1172, height: 884 }],
  ])('puts the scene beside the form on %s', (_, page) => {
    const layout = signInLayout({ ...page, step: 'email' })

    expect(layout.split).toBe(true)
    expect(layout.sceneHeight).toBe(page.height - SCENE_INSET * 2)
    expect(page.width - layout.sceneWidth).toBeGreaterThan(330)
  })

  it.each([
    ['a folded iPhone Duo', { width: 466, height: 678, right: 84 }],
    ['an iPad held upright', { width: 820, height: 1180 }],
    ['an open iPhone Duo beside the sidebar', { width: 680, height: 669, right: 84 }],
  ])('keeps the scene above the form on %s', (_, page) => {
    expect(signInLayout({ ...page, step: 'welcome' }).split).toBe(false)
  })

  it('shrinks the scene under the keyboard, without losing the way back', () => {
    const rest = signInLayout({ ...phone, step: 'email' })
    const typing = signInLayout({ ...phone, step: 'email', keyboard: 336 })

    expect(typing.sceneHeight).toBeLessThan(rest.sceneHeight)
    expect(typing.sceneHeight).toBe(phone.top + 88)
  })

  it('drops the study card, then the bookmark, when the scene is low', () => {
    const shown = (layout: ReturnType<typeof signInLayout>) =>
      layout.cards.map(card => card.opacity)

    expect(shown(signInLayout({ ...phone, step: 'welcome' }))).toEqual([1, 1, 1, 1])
    expect(shown(signInLayout({ width: 360, height: 640, top: 24, step: 'welcome' }))).toEqual([
      1, 1, 0, 1,
    ])
    expect(shown(signInLayout({ ...phone, step: 'email', keyboard: 336 }))).toEqual([1, 1, 0, 0])
  })

  it('gathers the cards into Strobi once signed in', () => {
    const { cards } = signInLayout({ ...phone, step: 'done' })

    expect(cards.every(card => card.x === 0 && card.y === 0 && card.opacity === 0)).toBe(true)
  })

  it('gives a form taller than expected its real height', () => {
    const layout = signInLayout({ ...phone, step: 'welcome', formContent: 600 })

    expect(layout.sceneHeight).toBe(phone.height - 600)
  })
})
