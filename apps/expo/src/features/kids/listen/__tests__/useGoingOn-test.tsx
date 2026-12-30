import { act, create } from 'react-test-renderer'

import type { ListeningStatus } from '../player'
import { useGoingOn } from '../useGoingOn'

const listen = () => {
  let current!: ReturnType<typeof useGoingOn>
  const Listener = ({ status, immersed }: { status: ListeningStatus; immersed: boolean }) => {
    current = useGoingOn(status, immersed)
    return null
  }
  const view = (status: ListeningStatus, immersed: boolean) => (
    <Listener status={status} immersed={immersed} />
  )
  let tree!: ReturnType<typeof create>
  act(() => {
    tree = create(view('idle', false))
  })
  return {
    to: (status: ListeningStatus, immersed = false) =>
      act(() => tree.update(view(status, immersed))),
    stopped: () => current.stopped(),
    telling: () => current.telling(),
  }
}

it('tells the next story as this one was heard', () => {
  const story = listen()
  expect(story.telling()).toBeUndefined()
  story.to('loading')
  story.to('playing')
  story.to('ended')
  expect(story.telling()).toBe('told')
})

it('keeps the storyteller at the front, although she leaves with the last word', () => {
  const story = listen()
  story.to('playing')
  story.to('playing', true)
  story.to('ended', true)
  story.to('ended', false)
  expect(story.telling()).toBe('teller')
})

it('goes on in silence for who stopped the voice, closed it, or lost it', () => {
  const story = listen()
  story.to('playing', true)
  story.stopped()
  story.to('paused', true)
  expect(story.telling()).toBeUndefined()
  story.to('playing')
  expect(story.telling()).toBe('told')
  story.to('idle')
  expect(story.telling()).toBeUndefined()
  story.to('playing')
  story.to('failed')
  expect(story.telling()).toBeUndefined()
})
