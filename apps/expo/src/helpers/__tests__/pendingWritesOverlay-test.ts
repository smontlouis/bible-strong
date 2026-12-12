import { mergeStudiesSnapshot, type PendingWriteTargets } from '~helpers/pendingWritesOverlay'

const noPending = (): PendingWriteTargets => ({ written: new Set(), deleted: new Set() })

describe('mergeStudiesSnapshot', () => {
  it('adds the studies the store lacks and keeps those only the store has', () => {
    const local = { mine: { id: 'mine', modified_at: 5 } }
    const remote = {
      a: { id: 'a', modified_at: 1 },
      b: { id: 'b', modified_at: 2 },
    }

    expect(mergeStudiesSnapshot(remote, local, noPending())).toEqual({
      mine: { id: 'mine', modified_at: 5 },
      a: { id: 'a', modified_at: 1 },
      b: { id: 'b', modified_at: 2 },
    })
  })

  it('takes a server copy edited later, and keeps a local copy at least as recent', () => {
    const local = {
      stale: { id: 'stale', title: 'Old', modified_at: 1 },
      fresh: { id: 'fresh', title: 'Local', modified_at: 9 },
    }
    const remote = {
      stale: { id: 'stale', title: 'From iPad', modified_at: 3 },
      fresh: { id: 'fresh', title: 'Server', modified_at: 9 },
    }

    expect(mergeStudiesSnapshot(remote, local, noPending())).toEqual({
      stale: { id: 'stale', title: 'From iPad', modified_at: 3 },
      fresh: { id: 'fresh', title: 'Local', modified_at: 9 },
    })
  })

  it('leaves the studies queued writes will still change', () => {
    const local = { edited: { id: 'edited', title: 'Not sent yet', modified_at: 1 } }
    const remote = {
      edited: { id: 'edited', title: 'Server', modified_at: 4 },
      deleted: { id: 'deleted', modified_at: 4 },
    }
    const pending: PendingWriteTargets = {
      written: new Set(['edited']),
      deleted: new Set(['deleted']),
    }

    expect(mergeStudiesSnapshot(remote, local, pending)).toBeUndefined()
  })

  it('reports no change when the store already holds every study', () => {
    const study = { id: 'a', modified_at: 2 }

    expect(mergeStudiesSnapshot({ a: { ...study } }, { a: study }, noPending())).toBeUndefined()
  })
})
