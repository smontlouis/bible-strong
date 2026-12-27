import React, { act } from 'react'
import { create } from 'react-test-renderer'
import { Platform } from 'react-native'
import { useBookCurlGesture } from '../useBookCurlGesture'

const mockEnabled = jest.fn()
jest.mock('react-native', () => ({ Platform: { OS: 'web' } }))
jest.mock('react-native-gesture-handler', () => ({
  Gesture: {
    Pan: () => {
      const gesture: object = new Proxy(
        {},
        {
          get: (_, name) => (value: unknown) => {
            if (name === 'enabled') mockEnabled(value)
            return gesture
          },
        }
      )
      return gesture
    },
  },
}))

function Reader() {
  useBookCurlGesture(false)
  return null
}

const enabledOn = (os: string) => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  ;(Platform as { OS: string }).OS = os
  mockEnabled.mockClear()
  act(() => {
    create(<Reader />)
  })
  return mockEnabled.mock.calls
}

// Enabled on the web, the gesture sets `touch-action: none` on the reader's scroller: no finger
// scrolls the text any more.
it('leaves the reader to the browser on the web', () => {
  expect(enabledOn('web')).toEqual([[false]])
})

it('turns the pages under the finger on iOS and Android', () => {
  expect(enabledOn('ios')).toEqual([[true]])
  expect(enabledOn('android')).toEqual([[true]])
})
