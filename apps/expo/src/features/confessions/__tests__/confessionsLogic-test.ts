import content from '../content/confessions.fr.json'
import {
  doctrineMatches,
  formatShare,
  matchesQuery,
  positionOf,
  positionShare,
  proximity,
  rankPositions,
  traditionProfile,
} from '../confessionsLogic'
import type { ConfessionsContent } from '../types'

const data = content as unknown as ConfessionsContent
const doctrine = (id: string) => data.doctrines.find(d => d.id === id)!

describe('confessions logic', () => {
  it('weighs a position by the populations whose Church teaches it', () => {
    expect(positionShare(data, { C: 1 })).toBeCloseTo((1273 / 2645) * 100)
    expect(positionShare(data, { P: 0.5, A: 1 })).toBeCloseTo(((605 * 0.5 + 23.7) / 2645) * 100)
    expect(positionShare(data, { n: 26.45 })).toBeCloseTo(1)
    expect(positionShare(data, null)).toBeNull()
  })

  it('prints shares as the page does', () => {
    expect(formatShare(48.1, 'fr')).toBe('48 %')
    expect(formatShare(0.89, 'fr')).toBe('0,9 %')
    expect(formatShare(0.89, 'en')).toBe('0.9%')
    expect(formatShare(0.89, 'de')).toBe('0,9 %')
    expect(formatShare(0.89, 'pt')).toBe('0,9%')
    expect(formatShare(48.1, 'nl')).toBe('48%')
    expect(formatShare(12, 'fr', true)).toBe('≥ 12 %')
    expect(formatShare(null, 'fr')).toBe('—')
  })

  it('ranks the most widely held position first', () => {
    const ranked = rankPositions(data, doctrine('sabbat').positions)
    for (let i = 1; i < ranked.length; i++)
      expect(ranked[i - 1].share ?? -1).toBeGreaterThanOrEqual(ranked[i].share ?? -1)
  })

  it('gives every tradition one position at most per doctrine', () => {
    for (const d of data.doctrines)
      for (const t of data.traditions)
        expect(d.positions.filter(p => p.traditions.includes(t.id)).length).toBeLessThanOrEqual(1)
  })

  it('has a debate for every doctrine, with one explained position per position', () => {
    for (const d of data.doctrines) {
      const debate = data.debates[d.id]
      expect(debate).toBeDefined()
      expect(debate.positions.length).toBeGreaterThan(0)
      for (const p of debate.positions)
        for (const t of p.traditions) expect(data.traditions.some(x => x.id === t)).toBe(true)
    }
  })

  it('measures how close two traditions are', () => {
    const same = proximity(data.doctrines, 'luth', 'luth')
    expect(same.ratio).toBe(100)
    const r = proximity(data.doctrines, 'cat', 'tj')
    expect(r.same).toBeLessThan(r.compared)
    expect(positionOf(doctrine('sabbat'), 'adv')).toBeGreaterThanOrEqual(0)
  })

  it('splits a tradition into what it shares and what is its own, counting traditions', () => {
    const { shared, own, all } = traditionProfile(data, 'adv')
    expect(all.length).toBeGreaterThan(20)
    expect(shared.length + own.length).toBe(all.length)
    expect(own.every(({ position }) => position.traditions.length === 1)).toBe(true)
    // The largest tradition has positions of its own too.
    expect(traditionProfile(data, 'cat').own.length).toBeGreaterThan(0)
  })

  it('searches without accents or case', () => {
    expect(matchesQuery('Baptême', 'bapteme')).toBe(true)
    expect(matchesQuery('Sabbat', '  ')).toBe(true)
    expect(matchesQuery('Enfer', 'ciel')).toBe(false)
  })

  it('finds doctrines by their keywords and positions', () => {
    const ids = (query: string) =>
      data.doctrines.filter(d => doctrineMatches(d, query)).map(d => d.id)
    expect(ids('glossolalie')).toContain('dons')
    expect(ids('samedi')).toContain('sabbat')
    expect(ids('calvinisme')).toContain('predestination')
    expect(ids('Lucifer')).toContain('controverse')
    expect(ids('transsubstantiation')).toContain('cene')
  })
})
