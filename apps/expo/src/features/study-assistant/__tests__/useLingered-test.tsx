import React from 'react'
import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import { useLingered } from '../useLingered'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

describe('a reader lingering on a passage', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('lingers once the passage stays, not while verses run by', () => {
    const seen: boolean[] = []
    const Probe = ({ passage }: { passage?: string }) => {
      seen.push(useLingered(passage, 1000))
      return null
    }
    let renderer!: ReactTestRenderer
    act(() => {
      renderer = create(<Probe passage="43-3-16" />)
    })
    act(() => jest.advanceTimersByTime(600))
    act(() => renderer.update(<Probe passage="43-3-17" />))
    act(() => jest.advanceTimersByTime(600))
    expect(seen.at(-1)).toBe(false)
    act(() => jest.advanceTimersByTime(400))
    expect(seen.at(-1)).toBe(true)
    act(() => renderer.update(<Probe passage={undefined} />))
    expect(seen.at(-1)).toBe(false)
    act(() => renderer.unmount())
  })
})
