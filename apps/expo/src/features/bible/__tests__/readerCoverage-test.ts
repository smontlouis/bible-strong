import { isReaderCoveredByRoute } from '../readerCoverage'

describe('isReaderCoveredByRoute', () => {
  it('leaves the selection sheet to a reader opened as a page, like a plan passage on Android', () => {
    const page = { isInTab: false, pathname: '/bible-view' }
    expect(isReaderCoveredByRoute({ ...page, isScreenFocused: true })).toBe(false)
    expect(isReaderCoveredByRoute({ ...page, isScreenFocused: false })).toBe(true)
  })

  it('counts any route but the workspace and reading mode as over a Tab', () => {
    const tab = { isInTab: true, isScreenFocused: true }
    expect(isReaderCoveredByRoute({ ...tab, pathname: '/' })).toBe(false)
    expect(isReaderCoveredByRoute({ ...tab, pathname: '/reading' })).toBe(false)
    expect(isReaderCoveredByRoute({ ...tab, pathname: '/strong' })).toBe(true)
  })

  it('never covers an iOS form sheet, which presents its own sheets', () => {
    expect(
      isReaderCoveredByRoute({ isFormSheet: true, isScreenFocused: false, pathname: '/strong' })
    ).toBe(false)
  })
})
