import { premiumPitch } from '../premiumPitch'

it('speaks of what the reader came for, and of Premium as a whole otherwise', () => {
  expect(premiumPitch('kids_listen').title).toBe('premiumPlan.door.kids.title')
  expect(premiumPitch('assistant_limit').pitch).toBe('premiumPlan.door.assistant.pitch')
  expect(premiumPitch('strobi_settings').title).toBe('premiumPlan.headline')
  expect(premiumPitch('constructor').title).toBe('premiumPlan.headline')
  expect(premiumPitch().pitch).toBe('premiumPlan.pitch')
})
