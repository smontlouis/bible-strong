import React from 'react'
import { act, create } from 'react-test-renderer'

import { useTimelinePaintings } from '../useTimelinePaintings'

jest.mock('~helpers/atomWithAsyncStorage', () => {
  const { atom } = jest.requireActual<typeof import('jotai/vanilla')>('jotai/vanilla')
  return (_key: string, initialValue: unknown) => atom(initialValue)
})

const Reader = ({ refresh }: { refresh?: boolean }) => {
  useTimelinePaintings(refresh === undefined ? undefined : { refresh })
  return null
}

describe('the paintings of the timeline', () => {
  const fetchMock = jest.fn(async () => ({ ok: false }) as Response)

  beforeAll(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    globalThis.fetch = fetchMock as unknown as typeof fetch
  })

  it('are read again only by a page that shows them', async () => {
    let renderer: ReturnType<typeof create> | undefined
    // A reader without a Book introduction on screen keeps the copy of the device.
    await act(async () => {
      renderer = create(<Reader refresh={false} />)
    })
    expect(fetchMock).not.toHaveBeenCalled()

    // The introduction shows: the catalog is read again.
    await act(async () => renderer!.update(<Reader refresh />))
    expect(fetchMock).toHaveBeenCalledTimes(1)
    act(() => renderer!.unmount())
  })
})
