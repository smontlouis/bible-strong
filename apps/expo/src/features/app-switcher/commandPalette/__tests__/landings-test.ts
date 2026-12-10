import { createLandingTab, getToolLanding } from '../landings'
import { paletteScopes } from '../scopes'

jest.mock('~helpers/generateUUID', () => ({ __esModule: true, default: () => 'landing-tab' }))
jest.mock('~state/tabs', () => ({
  getDefaultData: (type: string) =>
    type === 'timeline' ? { title: 'Chronologie de la Bible', data: {} } : { data: {} },
}))
jest.mock('../../tabOpenRequest', () => ({ createPassageTab: jest.fn() }))

describe('tool landings', () => {
  it('gives every scope but the passage ones a page of its own', () => {
    const withoutLanding = paletteScopes
      .filter(scope => !getToolLanding(scope.type))
      .map(scope => scope.type)
    expect(withoutLanding).toEqual(['bible', 'compare'])
  })

  it('opens the plans catalog and the commentary library as routes', () => {
    expect(getToolLanding('plan')).toMatchObject({ kind: 'route', pathname: '/plans' })
    expect(getToolLanding('commentary')).toMatchObject({
      kind: 'route',
      pathname: '/commentary-library',
    })
    expect(getToolLanding(undefined)).toBeUndefined()
  })

  it('opens the other tools in a tab with nothing chosen yet', () => {
    const landing = getToolLanding('timeline')
    if (landing?.kind !== 'tab') throw new Error('expected a tab landing')
    expect(createLandingTab(landing)).toEqual({
      id: 'landing-tab',
      type: 'timeline',
      isRemovable: true,
      title: 'Chronologie de la Bible',
      data: {},
    })
  })
})
