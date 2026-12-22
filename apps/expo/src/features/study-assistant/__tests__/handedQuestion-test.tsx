import React from 'react'
import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import { handQuestionOver, useHandedQuestion, withHandedQuestion } from '../handedQuestion'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

describe('a question handed over by the feedback sheet', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('waits for the conversation to show, then is given once', () => {
    const compose = jest.fn()
    const Probe = ({ open }: { open: boolean }) => {
      useHandedQuestion(open, compose)
      return null
    }
    let renderer!: ReactTestRenderer
    act(() => {
      renderer = create(<Probe open={false} />)
    })
    act(() => handQuestionOver('  Qui est Melchisédek ? '))
    act(() => jest.advanceTimersByTime(5000))
    expect(compose).not.toHaveBeenCalled()

    act(() => renderer.update(<Probe open />))
    act(() => jest.advanceTimersByTime(5000))
    expect(compose.mock.calls).toEqual([['Qui est Melchisédek ?']])

    act(() => renderer.update(<Probe open={false} />))
    act(() => renderer.update(<Probe open />))
    act(() => jest.advanceTimersByTime(5000))
    expect(compose).toHaveBeenCalledTimes(1)
    act(() => renderer.unmount())
  })

  it('keeps the draft already in the composer', () => {
    expect(withHandedQuestion('', 'Qui est Abel ?')).toBe('Qui est Abel ?')
    expect(withHandedQuestion('Et Caïn ?', '')).toBe('Et Caïn ?')
    expect(withHandedQuestion('Et Caïn ?\n', 'Qui est Abel ?')).toBe('Et Caïn ?\n\nQui est Abel ?')
  })
})
