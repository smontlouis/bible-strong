import React, { act } from 'react'
import { create } from 'react-test-renderer'
import { WorkspaceReader, WorkspaceReaderHost } from '../WorkspaceReader'

jest.mock('react-native', () => ({
  StyleSheet: { flatten: (style: unknown) => style, absoluteFill: {} },
  View: 'View',
}))
jest.mock('react-native-teleport', () => ({ Portal: 'Portal', PortalHost: 'PortalHost' }))
jest.mock('~common/ui/Box', () => ({ AnimatedBox: 'AnimatedBox' }))
jest.mock('~themes/ThemeProvider', () => ({ useTheme: () => ({ colors: { reverse: '#fff' } }) }))
jest.mock('../CachedTabScreens', () => 'CachedTabScreens')
jest.mock('~features/bible/BookSelectorSheet/BookSelectorSheetProvider', () => ({
  BookSelectorSheetProvider: 'BookSelectorSheetProvider',
}))
jest.mock('../context/TabContext', () => ({ TabContextProvider: 'TabContextProvider' }))

it('keeps the reader in the last tabs route on the stack, and out of sight without one', () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  const screen = (routes: string[]) => (
    <>
      <WorkspaceReader layout="wide" />
      {routes.map(route => (
        <WorkspaceReaderHost key={route} layout="wide" />
      ))}
    </>
  )
  let view: ReturnType<typeof create>
  act(() => {
    view = create(screen([]))
  })
  const portal = () => view.root.findByType('Portal' as never).props
  const hosts = () => view.root.findAllByType('PortalHost' as never).map(host => host.props.name)
  expect(portal().hostName).toBeUndefined()
  expect(Object.assign({}, ...portal().style.flat())).toMatchObject({
    opacity: 0,
    pointerEvents: 'none',
  })

  act(() => view.update(screen(['first'])))
  const [first] = hosts()
  expect(portal().hostName).toBe(first)
  // Without it, the iOS sidebar loses its touches while a page covers the tabs' route.
  expect(Object.assign({}, ...portal().style.flat())).toMatchObject({ overflow: 'hidden' })

  act(() => view.update(screen(['first', 'second'])))
  expect(hosts()).toHaveLength(2)
  expect(portal().hostName).toBe(hosts()[1])

  act(() => view.update(screen(['first'])))
  expect(portal().hostName).toBe(first)
  act(() => view.unmount())
})
