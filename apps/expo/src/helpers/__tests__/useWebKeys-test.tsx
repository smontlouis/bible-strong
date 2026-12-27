import { act, create } from 'react-test-renderer'

import { useWebKeys } from '../useWebKeys'

jest.mock('react-native', () => ({ Platform: { OS: 'web' } }))

class FakeElement {
  constructor(
    public tagName: string,
    public isContentEditable = false
  ) {}
}

const listeners = new Set<(event: KeyboardEvent) => void>()
const press = (key: string, more: object = {}) => {
  const event = {
    key,
    target: new FakeElement('DIV'),
    defaultPrevented: false,
    preventDefault: jest.fn(),
    ...more,
  }
  listeners.forEach(listener => listener(event as unknown as KeyboardEvent))
  return event
}

const Page = ({ active, onNext }: { active: boolean; onNext: () => void }) => {
  useWebKeys({ ArrowRight: onNext }, active)
  return null
}

describe('useWebKeys', () => {
  const { window: windowBefore, HTMLElement: elementBefore } = globalThis
  beforeAll(() => {
    Object.assign(globalThis, {
      HTMLElement: FakeElement,
      window: {
        addEventListener: (_: string, listener: (event: KeyboardEvent) => void) =>
          listeners.add(listener),
        removeEventListener: (_: string, listener: (event: KeyboardEvent) => void) =>
          listeners.delete(listener),
      },
    })
  })
  afterAll(() => {
    Object.assign(globalThis, { window: windowBefore, HTMLElement: elementBefore })
  })

  const onNext = jest.fn()
  const show = (active: boolean) => {
    onNext.mockClear()
    let page!: ReturnType<typeof create>
    act(() => {
      page = create(<Page active={active} onNext={onNext} />)
    })
    return page
  }

  it('answers its keys, and leaves the others to the browser', () => {
    const page = show(true)
    expect(press('ArrowRight').preventDefault).toHaveBeenCalled()
    expect(press('ArrowDown').preventDefault).not.toHaveBeenCalled()
    expect(onNext).toHaveBeenCalledTimes(1)
    act(() => page.unmount())
    expect(listeners.size).toBe(0)
  })

  it('leaves the keys of a field, of a shortcut, and those already answered', () => {
    const page = show(true)
    press('ArrowRight', { target: new FakeElement('INPUT') })
    press('ArrowRight', { target: new FakeElement('DIV', true) })
    press('ArrowRight', { metaKey: true })
    press('ArrowRight', { defaultPrevented: true })
    expect(onNext).not.toHaveBeenCalled()
    act(() => page.unmount())
  })

  it('listens only while its page is the one shown', () => {
    const page = show(false)
    press('ArrowRight')
    expect(onNext).not.toHaveBeenCalled()
    act(() => page.unmount())
  })
})
