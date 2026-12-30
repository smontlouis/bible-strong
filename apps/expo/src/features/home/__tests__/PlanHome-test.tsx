import React from 'react'
import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import PlanHome from '../PlanHome'

type Participation = { id: string; status: string; readingSlices: object; custom?: object }

const mockState = {
  plan: {
    myPlans: [] as { id: string }[],
    ongoingPlans: [] as Participation[],
  },
}
const mockCovers = [
  { id: 'bible-strong-mark-fr', title: 'Découvrir Jésus avec Marc' },
  { id: 'bibleproject-gospels-fr', title: 'Évangiles' },
]

jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }))
jest.mock('react-redux', () => ({
  useSelector: (select: (state: typeof mockState) => unknown) => select(mockState),
  useDispatch: () => () => {},
}))
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }),
}))
jest.mock('~helpers/storage', () => {
  const stored = new Map<string, string>()
  return {
    storage: {
      getString: (key: string) => stored.get(key),
      set: (key: string, value: string) => stored.set(key, value),
      remove: (key: string) => stored.delete(key),
    },
  }
})
jest.mock('~helpers/useLanguage', () => ({
  __esModule: true,
  default: () => 'fr',
  useAppResourceLanguage: () => 'fr',
}))
jest.mock('~helpers/firebase', () => ({ doc: () => {}, getDoc: () => {}, firebaseDb: {} }))
jest.mock('@tanstack/react-query', () => ({ useQuery: () => ({ data: mockCovers }) }))
jest.mock('expo-asset', () => ({ Asset: { loadAsync: () => new Promise(() => {}) } }))
jest.mock('expo-image', () => ({ Image: () => null }))
jest.mock('~assets/images/new-tab/notes-writer.webp', () => 1)
jest.mock('expo-router', () => ({ useRouter: () => ({ push: () => {} }) }))
jest.mock('~redux/modules/plan', () => ({ addPlan: () => ({ type: 'add' }) }))
jest.mock('~features/plans/plan.hooks', () => ({
  useComputedPlanItems: () =>
    mockState.plan.myPlans.map(plan => ({ ...plan, title: plan.id, kind: 'reading-plan' })),
  useDownloadFollowedPlans: () => {},
  useUpdatePlans: () => {},
}))
jest.mock('~features/plans/useReadingPlanRow', () => ({
  useReadingPlanRow: () => ({ detail: '16 jours', open: () => {} }),
}))
jest.mock('~features/plans/FollowedPlanCard', () => ({
  __esModule: true,
  default: ({ plan }: { plan: { id: string } }) => `followed:${plan.id}`,
}))
jest.mock('../HomeSectionTitle', () => ({
  __esModule: true,
  default: ({ title }: { title: string }) => title,
}))
jest.mock('../homeLayout', () => ({
  HOME_GUTTER: 20,
  HomeGrid: ({ children }: React.PropsWithChildren) => children,
  useHomeLayout: () => ({ wide: false, content: 350 }),
}))
jest.mock('~common/HorizontalControlScrollView', () => ({
  __esModule: true,
  default: ({ children }: React.PropsWithChildren) => children,
}))
jest.mock('~common/Link', () => ({
  __esModule: true,
  default: ({ children }: React.PropsWithChildren) => children,
}))
jest.mock('~common/ui/Box', () => ({
  __esModule: true,
  default: ({ children }: React.PropsWithChildren) => children ?? null,
}))
jest.mock('~common/ui/Card', () => ({
  __esModule: true,
  default: ({ children }: React.PropsWithChildren) => children,
}))
jest.mock('~common/ui/Text', () => ({
  __esModule: true,
  default: ({ children }: React.PropsWithChildren) => children,
}))
jest.mock('~common/ui/Icon', () => ({ FeatherIcon: () => null }))
jest.mock('~common/ui/ListSection', () => ({ ListSeparator: () => null }))

const text = () => {
  let tree: ReactTestRenderer | undefined
  act(() => {
    tree = create(<PlanHome />)
  })
  const shown = JSON.stringify(tree?.toJSON())
  act(() => tree?.unmount())
  return shown
}

const follow = (participation: Partial<Participation> & { id: string }) => {
  mockState.plan.myPlans.push({ id: participation.id })
  mockState.plan.ongoingPlans.push({ status: 'Progress', readingSlices: {}, ...participation })
}

describe('PlanHome', () => {
  beforeEach(() => {
    mockState.plan.myPlans = []
    mockState.plan.ongoingPlans = []
  })

  it('offers to create a plan, then plans to start, to a reader who follows none', () => {
    const shown = text()
    expect(shown).toContain('readingPlans.tab')
    expect(shown.indexOf('customPlan.cta')).toBeLessThan(shown.indexOf('Évangiles'))
    expect(shown).toContain('Découvrir Jésus avec Marc')
    // The row ends in the way to every plan.
    expect(shown.indexOf('history.seeAll')).toBeGreaterThan(shown.indexOf('Évangiles'))
  })

  it('keeps the offer while the reader only follows plans of the catalogue', () => {
    follow({ id: 'bible-strong-mark-fr' })
    const shown = text()
    expect(shown).toContain('followed:bible-strong-mark-fr')
    expect(shown).toContain('customPlan.cta')
    // A started plan is a row, no longer a cover.
    expect(shown).not.toContain('Découvrir Jésus avec Marc')
  })

  it('drops the offer with the first plan of their own, even once that plan is removed', () => {
    follow({ id: 'custom-1', custom: {} })
    expect(text()).not.toContain('customPlan.cta')
    mockState.plan.myPlans = []
    mockState.plan.ongoingPlans = []
    const shown = text()
    expect(shown).not.toContain('customPlan.cta')
    expect(shown).toContain('Évangiles')
  })
})
