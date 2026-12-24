import {
  familiesRaisedBy,
  levelsOf,
  noteStepAction,
  stepsToAnnounce,
  takeStepActions,
} from '../stepWatch'
import { family, type StepFamilyId } from '../steps'

const touched = (...ids: StepFamilyId[]) => new Set(ids)

describe('levelsOf', () => {
  it('gives the index of the last level reached, and leaves out a family with none', () => {
    const reached = (thresholds: number[]) =>
      thresholds.map(threshold => ({
        threshold,
        date: '2026-12-13',
        item: { kind: 'kept' as const },
      }))
    expect(
      levelsOf([
        family('keep', 6, reached([1, 5])),
        family('annotate', 0, []),
        family('meet', 1, reached([1])),
      ])
    ).toEqual({ keep: 1, meet: 0 })
  })
})

describe('stepsToAnnounce', () => {
  it('stays silent the first time and takes what is reached as its reference', () => {
    expect(
      stepsToAnnounce({
        reference: undefined,
        current: { keep: 3 },
        touched: touched('keep'),
        reset: false,
      })
    ).toEqual({ announce: [], next: { keep: 3 } })
  })

  it('announces each level above the reference in a family touched here', () => {
    expect(
      stepsToAnnounce({
        reference: { keep: 1, annotate: 4 },
        current: { keep: 3, annotate: 4, meet: 0 },
        touched: touched('keep', 'meet'),
        reset: false,
      })
    ).toEqual({
      announce: [
        { family: 'keep', level: 2 },
        { family: 'keep', level: 3 },
        { family: 'meet', level: 0 },
      ],
      next: { keep: 3, annotate: 4, meet: 0 },
    })
  })

  it('moves the reference without a word for a rise that came from the account', () => {
    expect(
      stepsToAnnounce({
        reference: { annotate: 1 },
        current: { annotate: 5 },
        touched: touched(),
        reset: false,
      })
    ).toEqual({ announce: [], next: { annotate: 5 } })
  })

  it('never lowers the reference, so a level lost and reached again is not announced twice', () => {
    const lost = stepsToAnnounce({
      reference: { keep: 4 },
      current: { keep: 2 },
      touched: touched('keep'),
      reset: false,
    })
    expect(lost).toEqual({ announce: [], next: { keep: 4 } })
    expect(
      stepsToAnnounce({
        reference: lost.next,
        current: { keep: 4 },
        touched: touched('keep'),
        reset: false,
      }).announce
    ).toEqual([])
  })

  it('stays silent after a reset and takes what is reached now, even lower', () => {
    expect(
      stepsToAnnounce({
        reference: { keep: 4 },
        current: { keep: 6, read: 0 },
        touched: touched('keep'),
        reset: true,
      })
    ).toEqual({ announce: [], next: { keep: 6, read: 0 } })
    expect(
      stepsToAnnounce({ reference: { keep: 4 }, current: {}, touched: touched(), reset: true }).next
    ).toEqual({})
  })
})

describe('familiesRaisedBy', () => {
  it('maps what is done here to the families it can raise', () => {
    expect(
      familiesRaisedBy({
        type: 'activity/recordActivity',
        payload: { kind: 'read', chapter: '43-3' },
      })
    ).toEqual(['read', 'persevere'])
    expect(
      familiesRaisedBy({ type: 'activity/recordActivity', payload: { kind: 'meditation' } })
    ).toEqual(['meditate', 'persevere'])
    expect(
      familiesRaisedBy({ type: 'activity/recordActivity', payload: { kind: 'plan' } })
    ).toEqual(['persevere'])
    expect(familiesRaisedBy({ type: 'activity/recordElsewhere', payload: {} })).toEqual([
      'read',
      'persevere',
    ])
    expect(familiesRaisedBy({ type: 'user/ADD_HIGHLIGHT', payload: {} })).toEqual(['keep'])
    // A study is created by its first update, which carries its creation date; later ones raise nothing.
    expect(
      familiesRaisedBy({ type: 'user/UPDATE_STUDY', payload: { id: 's', created_at: 1 } })
    ).toEqual(['build'])
    expect(
      familiesRaisedBy({ type: 'user/UPDATE_STUDY', payload: { id: 's', title: 'T' } })
    ).toBeUndefined()
    expect(
      familiesRaisedBy({ type: 'cards/collectCard', payload: { id: 'a', collectedAt: 1 } })
    ).toEqual(['meet'])
    expect(
      familiesRaisedBy({
        type: 'activity/recordFirstDate',
        payload: { field: 'words', key: 'H430' },
      })
    ).toEqual(['deepen'])
  })

  it('leaves out the levels the journal keeps, and resets on a sign-in or an import', () => {
    expect(
      familiesRaisedBy({
        type: 'activity/recordFirstDate',
        payload: { field: 'steps', key: 'keep:1' },
      })
    ).toBeUndefined()
    expect(familiesRaisedBy({ type: 'user/onUserLoginSuccess' })).toBe('reset')
    expect(familiesRaisedBy({ type: 'user/importData', payload: {} })).toBe('reset')
  })
})

describe('noteStepAction', () => {
  it('collects the families touched until they are taken, and a reset forgets them', () => {
    takeStepActions()
    noteStepAction({ type: 'user/ADD_HIGHLIGHT', payload: {} })
    expect(takeStepActions()).toEqual({ touched: touched('keep'), reset: false })
    expect(takeStepActions()).toEqual({ touched: touched(), reset: false })
    noteStepAction({ type: 'user/ADD_HIGHLIGHT', payload: {} })
    noteStepAction({ type: 'user/onUserLoginSuccess' })
    expect(takeStepActions()).toEqual({ touched: touched(), reset: true })
  })
})
