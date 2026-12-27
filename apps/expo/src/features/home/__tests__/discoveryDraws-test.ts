import type { StrongLexiconListedEntity } from '@bible-strong/resource-domain/strong-lexicon'

import type { TimelineEvent, TimelineSection } from '~features/timeline/types'
import {
  drawEntity,
  drawTimelineEvent,
  getEntityDrawPool,
  getTimelineDrawPool,
  MIN_PAINTED_POOL,
  pickRandom,
} from '../discoveryDraws'

const entity = (
  uniqueName: string,
  category: StrongLexiconListedEntity['category'],
  chapterCount = 1
): StrongLexiconListedEntity => ({
  uniqueName,
  name: uniqueName.split('@')[0],
  category,
  type: category === 'person' ? 'Male' : 'City',
  brief: '',
  chapterCount,
})

const event = (slug: string, image?: string): TimelineEvent => ({
  id: slug.length,
  slug,
  title: slug,
  titleEn: slug,
  image,
  start: -1000,
  end: -1000,
  row: 0,
  type: 'major',
})

const section = (events: TimelineEvent[]) => ({ events }) as unknown as TimelineSection

describe('pickRandom', () => {
  it('never draws the previous item again when there is another', () => {
    expect(pickRandom(['a', 'b'], 'a', () => 0)).toBe('b')
    expect(pickRandom(['a', 'b'], 'b', () => 0.99)).toBe('a')
  })

  it('keeps a single item and draws nothing from an empty pool', () => {
    expect(pickRandom(['a'], 'a')).toBe('a')
    expect(pickRandom([], undefined)).toBeUndefined()
  })
})

describe('entity draws', () => {
  const people = Array.from({ length: MIN_PAINTED_POOL }, (_, index) =>
    entity(`Painted${index}@Gen`, 'person')
  )
  const entities = [
    ...people,
    entity('Abraham@Gen', 'person', 40),
    entity('Jerusalem@Gen', 'place', 351),
    entity('Zorathites@1Ch', 'group', 1),
  ]

  it('keeps to the painted entities of the family when there are enough', () => {
    const painted = (name: string) => name.startsWith('Painted')
    const pool = getEntityDrawPool(entities, 'person', painted)
    expect(pool).toHaveLength(MIN_PAINTED_POOL)
    expect(pool.every(item => item.category === 'person')).toBe(true)
  })

  it('adds the well-known unpainted ones when few are painted', () => {
    const pool = getEntityDrawPool(entities, 'person', name => name === 'Painted0@Gen')
    expect(pool.map(item => item.uniqueName)).toEqual(['Painted0@Gen', 'Abraham@Gen'])
    expect(getEntityDrawPool(entities, 'place', () => false)).toEqual([entities.at(-2)])
  })

  it('draws another entity than the one shown', () => {
    const painted = (name: string) => name === 'Painted0@Gen'
    expect(drawEntity(entities, 'person', painted, 'Painted0@Gen', () => 0)?.uniqueName).toBe(
      'Abraham@Gen'
    )
    // A pool of one keeps showing it rather than nothing.
    expect(drawEntity(entities, 'place', () => false, 'Jerusalem@Gen')?.name).toBe('Jerusalem')
  })
})

describe('timeline draws', () => {
  it('prefers the painted events and falls back to those with a picture', () => {
    const many = Array.from({ length: MIN_PAINTED_POOL }, (_, index) => event(`p${index}`))
    const sections = [section([...many, event('with-image', 'x.jpg'), event('bare')])]
    expect(getTimelineDrawPool(sections, slug => slug.startsWith('p'))).toHaveLength(
      MIN_PAINTED_POOL
    )
    expect(getTimelineDrawPool(sections, slug => slug === 'p0').map(item => item.slug)).toEqual([
      'p0',
      'with-image',
    ])
  })

  it('draws another event than the one shown', () => {
    const sections = [section([event('a', 'a.jpg'), event('b', 'b.jpg')])]
    expect(
      drawTimelineEvent(
        sections,
        () => false,
        'a',
        () => 0
      )?.slug
    ).toBe('b')
  })
})
